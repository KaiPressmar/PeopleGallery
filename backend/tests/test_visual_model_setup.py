import hashlib
import tempfile
import unittest
from io import BytesIO
from pathlib import Path
from unittest.mock import Mock, patch
from zipfile import ZipFile

from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.api.visual_model_setup import create_visual_model_setup_router
from backend.models import visual_model
from backend.models.visual_model import VisualModelUnavailable, load_visual_encoder, visual_model_installed
from backend.services.model_package_activity import ModelPackageActivity


class VisualModelSetupTests(unittest.TestCase):
    def test_inference_without_weights_never_downloads(self):
        with (
            tempfile.TemporaryDirectory() as temporary,
            patch("backend.models.visual_model._install_weights") as install,
        ):
            data = Path(temporary)
            self.assertFalse(visual_model_installed(data))
            with self.assertRaises(VisualModelUnavailable):
                load_visual_encoder(data)
            install.assert_not_called()
            self.assertEqual(list(data.iterdir()), [])

    def test_retired_download_never_fetches_mobile_weights(self):
        app = FastAPI()
        app.include_router(create_visual_model_setup_router(Path("visual-model-test")))
        route = "/api/setup/visual-model"
        with (
            TestClient(app) as client,
            patch("backend.api.visual_model_setup.semantic_model_health", return_value="missing") as health,
            patch.object(visual_model, "download_visual_model") as download,
        ):
            self.assertEqual(client.get(route).json(), {"installed": False})
            self.assertEqual(client.post(route + "/download").status_code, 410)
            self.assertEqual(client.post(route + "/download", headers={"X-Model-Setup": "1"}).status_code, 410)
            download.assert_not_called()
            health.return_value = "ready"
            response = client.get(route)
            self.assertEqual(response.headers["Cache-Control"], "no-store")
            self.assertEqual(response.json(), {"installed": True})

    def test_completion_during_status_probe_checks_installation_again(self):
        activity = ModelPackageActivity()
        activity.begin("download", "installing")

        def finish_during_first_check():
            if check_installed.call_count == 1:
                activity.finish()
                return False
            return True

        check_installed = Mock(side_effect=finish_during_first_check)
        status = activity.status(check_installed)
        self.assertTrue(status["installed"])
        self.assertEqual(status["operation"]["state"], "completed")
        self.assertEqual(check_installed.call_count, 2)

    def test_reports_measured_transfer_then_checks_and_publishes_weights(self):
        weights = b"fixture tensor bytes"
        archive = BytesIO()
        with ZipFile(archive, "w") as package:
            package.writestr("tensor", weights)
        checkpoint = archive.getvalue()
        recipe = {
            "checkpoint_sha256": hashlib.sha256(checkpoint).hexdigest(),
            "weights_sha256": hashlib.sha256(weights).hexdigest(),
            "chunks": [("tensor", len(weights))],
        }
        for content_length in (None, len(checkpoint)):
            with self.subTest(content_length=content_length), tempfile.TemporaryDirectory() as temporary:
                response = BytesIO(checkpoint)
                response.headers = {"Content-Length": str(content_length)} if content_length else {}
                updates = []
                destination = Path(temporary) / "weights"
                with patch.object(visual_model.urllib.request, "urlopen", return_value=response):
                    visual_model._install_weights(destination, recipe, lambda *phase: updates.append(phase))
                self.assertEqual(destination.read_bytes(), weights)
                self.assertEqual(
                    updates,
                    [
                        ("connecting", None, None),
                        ("downloading", 0, content_length),
                        ("downloading", len(checkpoint), content_length),
                        ("verifying", None, None),
                        ("installing", None, None),
                    ],
                )
