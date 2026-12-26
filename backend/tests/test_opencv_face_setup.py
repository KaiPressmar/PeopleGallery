"""Offline checks for explicit downloads, model choice and the OpenCV pipeline."""

import hashlib
import unittest
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import Mock, patch
from zipfile import ZipFile

import numpy as np
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.api import face_model_setup as api
from backend.db import schema
from backend.models import face_model, opencv_face
from backend.models.embedding_space import SFACE_SPACE
from backend.services import face_model_setup as legacy, opencv_face_setup as setup

_URL = "/api/setup/face-model"
_HEADERS = {"X-Model-Setup": "1"}
_CONTENT = {"detection": b"test Yunet", "recognition": b"test SFace"}


class OpenCVFaceSetupTest(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.wake = Mock()
        for module, attr, value in (
            (legacy, "get_data_root", lambda: self.root),
            (legacy, "_legacy_pack", lambda: self.root / "legacy"),
            (api, "get_data_root", lambda: self.root),
            (schema, "DB_PATH", str(self.root / "database.sqlite")),
            (setup, "SIZES", {key: len(body) for key, body in _CONTENT.items()}),
            (setup, "OPENCV_SHA256", {key: hashlib.sha256(body).hexdigest() for key, body in _CONTENT.items()}),
            (setup, "_mandatory_roots", {}),
            (face_model, "_active_model", None),
            (face_model, "_last_provider_error", None),
        ):
            mock = patch.object(module, attr, value)
            mock.start()
            self.addCleanup(mock.stop)
        app = FastAPI()
        app.include_router(api.create_face_model_setup_router(on_installed=self.wake))
        self.client = TestClient(app)

    def download(self):
        with (
            patch("urllib.request.urlopen", side_effect=[BytesIO(body) for body in _CONTENT.values()]) as fetch,
            patch.object(opencv_face, "OpenCVFace") as load,
        ):
            response = self.client.post(_URL + "/download", headers=_HEADERS)
        self.assertEqual(response.status_code, 200, response.text)
        load.assert_called_once()
        self.assertEqual([call.args[0].split("/")[-1] for call in fetch.call_args_list], list(setup.FILES.values()))
        return response.json()

    def test_explicit_download_and_cached_retry(self):
        with patch("urllib.request.urlopen") as fetch:
            self.assertFalse(self.client.get(_URL).json()["installed"])
            self.assertEqual(self.client.post(_URL + "/download").status_code, 400)
            fetch.assert_not_called()
        self.assertIsNone(face_model.get_active_embedding_space())
        status = self.download()
        self.assertTrue(status["installed"])
        self.assertFalse(status["restart_required"])
        self.assertEqual(face_model.get_active_embedding_space(), SFACE_SPACE)
        self.wake.assert_called_once()
        with patch("urllib.request.urlopen") as fetch:
            self.assertEqual(self.client.post(_URL + "/download", headers=_HEADERS).json(), status)
            fetch.assert_not_called()
        with (
            patch.object(opencv_face, "OpenCVFace") as runtime,
            patch.object(legacy, "resolve_face_model_weights") as buffalo,
        ):
            model = face_model.FaceModel()
            self.assertEqual(model.embedding_space, SFACE_SPACE)
            self.assertEqual(model.compute_mode, "cpu")
            self.assertIs(model.detect_and_embed(None), runtime.return_value.infer.return_value)
            buffalo.assert_not_called()

    def test_mandatory_migration_blocks_legacy_even_without_opencv(self):
        self.assertIsNone(face_model.get_active_embedding_space())
        face_model.enable_mandatory_space()
        self.assertEqual(face_model.get_active_embedding_space(), SFACE_SPACE)
        with self.assertRaises(legacy.FaceModelUnavailable):
            face_model.FaceModel()
        self.assertFalse(self.download()["restart_required"])
        self.wake.assert_called_once()

    def test_retired_legacy_api_and_invalid_markers_cannot_select_old_runtime(self):
        marker = setup._root() / "face-model"
        marker.parent.mkdir()
        pack = legacy._legacy_pack()
        pack.mkdir()
        for name in ("a.onnx", "b.onnx"):
            (pack / name).write_bytes(b"custom")
        for content in (b"buffalo", b"", b"junk"):
            marker.write_bytes(content)
            self.assertEqual(face_model.get_active_embedding_space(), SFACE_SPACE)
            self.assertFalse(self.client.get(_URL).json()["installed"])
            with patch.object(face_model, "get_model") as load, self.assertRaises(legacy.FaceModelUnavailable):
                face_model.FaceModel()
            load.assert_not_called()
        for route in ("/select", "/import"):
            self.assertEqual(self.client.post(_URL + route, headers=_HEADERS).status_code, 404)
        self.assertFalse(self.download()["restart_required"])
        self.assertEqual(marker.read_bytes(), b"junk")
        self.assertTrue((pack / "a.onnx").exists())

    def test_cleanup_requires_complete_migration_and_only_removes_pinned_app_bundle(self):
        root = legacy._model_root()
        root.mkdir(parents=True)

        def bundle(letter):
            folder = root / ("bundle-" + letter * 32)
            folder.mkdir()
            for task, name in legacy.BUFFALO_WEIGHTS.items():
                (folder / name).write_bytes(_CONTENT[task])
            return folder

        managed = bundle("a")
        (root / "active").write_text(managed.name)
        untouched = bundle("b")
        (untouched / "user.txt").write_bytes(b"private")
        bad = bundle("c")
        (bad / legacy.BUFFALO_WEIGHTS["recognition"]).write_bytes(b"custom")
        outside = legacy._legacy_pack()
        outside.mkdir()
        for task, name in legacy.BUFFALO_WEIGHTS.items():
            (outside / name).write_bytes(_CONTENT[task])
        with (
            patch.object(legacy, "_WEIGHT_BYTES", setup.SIZES),
            patch.object(legacy, "PINNED_WEIGHT_SHA256", setup.OPENCV_SHA256),
            patch("backend.services.embedding_refresh.face_migration_status") as migration,
        ):

            def clean():
                return self.client.post(_URL + "/cleanup", headers=_HEADERS)

            migration.return_value = dict(pending=0, unavailable=0, complete=True)
            self.assertEqual(clean().status_code, 409)
            self.assertTrue(self.download()["legacy_cleanup_available"])
            self.assertEqual(self.client.post(_URL + "/cleanup").status_code, 400)
            for pending, unavailable in [(1, 0), (0, 1)]:
                migration.return_value = dict(pending=pending, unavailable=unavailable, complete=False)
                self.assertEqual(clean().status_code, 409)
                self.assertTrue(managed.exists())
            # Ambiguous crops do not depend on the obsolete detector. An offline photo stays pending.
            migration.return_value = dict(pending=0, unavailable=1, complete=True)
            self.assertEqual(clean().json()["removed_bundles"], 1)
            self.assertFalse(managed.exists())
            self.assertFalse((root / "active").exists())
            self.assertEqual(clean().json()["removed_bundles"], 0)
            for folder in (outside, untouched, bad):
                self.assertEqual((folder / legacy.BUFFALO_WEIGHTS["detection"]).read_bytes(), _CONTENT["detection"])
            self.assertEqual((untouched / "user.txt").read_bytes(), b"private")

    def test_cleanup_never_follows_symlinked_bundle(self):
        external = legacy._legacy_pack()
        external.mkdir()
        for task, filename in legacy.BUFFALO_WEIGHTS.items():
            (external / filename).write_bytes(_CONTENT[task])
        root = legacy._model_root()
        root.mkdir(parents=True)
        link = root / ("bundle-" + "a" * 32)
        try:
            link.symlink_to(external, target_is_directory=True)
        except OSError:
            self.skipTest("Symlinks require a platform privilege")
        (root / "active").write_text(link.name)
        with (
            patch.object(legacy, "_WEIGHT_BYTES", setup.SIZES),
            patch.object(legacy, "PINNED_WEIGHT_SHA256", setup.OPENCV_SHA256),
        ):
            self.assertEqual(legacy.remove_managed_legacy_bundles(), 0)
        self.assertTrue(link.is_symlink())
        self.assertEqual(len(list(external.iterdir())), 2)

    def test_bad_download_or_failed_inference_is_never_published(self):
        for last in (b"", b"x" * len(_CONTENT["recognition"]), b"oversize" * 10, _CONTENT["recognition"]):
            with (
                patch("urllib.request.urlopen", side_effect=[BytesIO(_CONTENT["detection"]), BytesIO(last)]),
                patch.object(opencv_face, "OpenCVFace", side_effect=legacy.ModelWeightsInvalid()) as probe,
            ):
                response = self.client.post(_URL + "/download", headers=_HEADERS)
                self.assertEqual(response.status_code, 422)
                self.assertEqual(probe.called, last == _CONTENT["recognition"])
                status = self.client.get(_URL).json()
                self.assertFalse(status["installed"])
                self.assertEqual(status["operation"]["state"], "failed")
                self.assertFalse(list((setup._root() / "opencv").iterdir()))
        self.wake.assert_not_called()

    def test_zip_import_is_offline_and_validates_integrity_on_reopen(self):
        archive = BytesIO()
        with ZipFile(archive, "w") as z:
            for task, name in setup.FILES.items():
                z.writestr(f"opencv/{name}", _CONTENT[task])
        with patch("urllib.request.urlopen") as fetch, patch.object(opencv_face, "OpenCVFace"):
            response = self.client.post(
                _URL + "/import-opencv",
                headers={**_HEADERS, "Content-Type": "application/zip"},
                content=archive.getvalue(),
            )
            self.assertTrue(response.json()["installed"])
            fetch.assert_not_called()
        setup.opencv_weights()["recognition"].write_bytes(b"corrupt")
        self.assertFalse(self.client.get(_URL).json()["installed"])
        with self.assertRaises(legacy.ModelWeightsInvalid):
            face_model.FaceModel()

    def test_storage_format_preserves_cosine(self):
        a, b = np.random.default_rng(17).normal(size=(2, 128)).astype(np.float32)
        x, y = map(opencv_face.encode_sface, (a, b))
        self.assertEqual(x.shape, (512,))
        self.assertEqual(x.dtype, np.float32)
        self.assertAlmostEqual(float(x @ x), 1, places=6)
        self.assertAlmostEqual(float(x @ y), float(a @ b / (np.linalg.norm(a) * np.linalg.norm(b))), places=6)
        for invalid in (np.zeros(128), np.ones(512), np.full(128, np.nan)):
            with self.assertRaises(legacy.ModelWeightsInvalid):
                opencv_face.encode_sface(invalid)

    def test_rgb_input_and_original_coordinates(self):
        model = opencv_face.OpenCVFace.__new__(opencv_face.OpenCVFace)
        model.detector = Mock()
        model.recognizer = Mock()
        model.recognizer.feature.return_value = np.ones((1, 128), dtype=np.float32)

        def detect(image):
            self.assertEqual(tuple(image[0, 0]), (33, 22, 11))
            return 1, np.array([[10, 20, 30, 40, *range(10), 0.95]], dtype=np.float32)

        model.detector.detect.side_effect = detect
        image = np.full((768, 2048, 3), [11, 22, 33], dtype=np.uint8)
        self.assertEqual(model.infer(image)[0]["bbox"], (20, 40, 60, 80))
        self.assertEqual(model.infer(image, 0.36).shape, (1, 5))
        model.recognizer.alignCrop.assert_called_once()
        full, row = model.recognizer.alignCrop.call_args.args
        self.assertEqual(full.shape, image.shape)
        np.testing.assert_equal(row[4:14], np.arange(10) * 2)
