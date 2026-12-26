"""Explicit, verified installation of the OpenCV pair and cleanup of verified legacy bundles."""

import hashlib
import os
import shutil
import urllib.request
from threading import Lock
from time import monotonic
from uuid import uuid4

from ..models.embedding_space import OPENCV_SHA256
from . import face_model_setup as setup

FILES = {"detection": "face_detection_yunet_2026may.onnx", "recognition": "face_recognition_sface_2021dec.onnx"}
SIZES = {"detection": 229738, "recognition": 38696353}
_BASE = "https://media.githubusercontent.com/media/opencv/opencv_zoo/48b10fa505aeb51fbd127fc60a5c660040e823b7/models"
_space_lock = Lock()
_mandatory_roots = {}


def _root():
    return setup.get_data_root() / "models"


def enable_mandatory_space():
    """Keep the SFace comparison boundary in force even if files go offline."""
    with _space_lock:
        _mandatory_roots[_root()] = True


def mandatory_space():
    root = _root()
    with _space_lock:
        if root not in _mandatory_roots:
            _mandatory_roots[root] = (
                (root / "opencv" / "active").exists()
                or (root / "buffalo_l" / "active").exists()
                or bool(setup._legacy_custom_files(setup._legacy_pack()))
            )
        return _mandatory_roots[root]


def opencv_weights():
    bundle = setup._published_pack(_root() / "opencv")
    if bundle is None:
        raise setup.FaceModelUnavailable()
    weights = {task: bundle / name for task, name in FILES.items()}
    try:
        for task, path in weights.items():
            if (
                path.is_symlink()
                or path.stat().st_size != SIZES[task]
                or setup.weight_sha256(path) != OPENCV_SHA256[task]
            ):
                raise setup.ModelWeightsInvalid("Installiere die OpenCV-Gesichtsmodelle erneut.")
    except OSError as error:
        raise setup.ModelWeightsInvalid("Die OpenCV-Gesichtsmodelle sind nicht lesbar.") from error
    return weights


def _installed():
    try:
        opencv_weights()
        return True
    except setup.FaceModelUnavailable:
        return False


def model_status():
    ready = _installed()
    legacy = setup.face_model_status()["installed"]
    if ready or legacy:
        enable_mandatory_space()
    return {
        "installed": ready,
        "opencv_installed": ready,
        "buffalo_installed": legacy,
        "active_model": "opencv",
        "selected_model": "opencv",
        "restart_required": False,
        "legacy_cleanup_available": any(setup.managed_legacy_bundles()),
    }


def _download(bundle, progress):
    total = sum(SIZES.values())
    received = 0
    deadline = monotonic() + 180
    for task, filename in FILES.items():
        url = f"{_BASE}/{filename.rsplit('_', 1)[0]}/{filename}"
        progress("connecting", received, total)
        digest = hashlib.sha256()
        remaining = SIZES[task]
        with urllib.request.urlopen(url, timeout=15) as response, (bundle / filename).open("xb") as target:
            while block := response.read1(min(remaining + 1, 128 * 1024)):
                if monotonic() > deadline:
                    raise TimeoutError("OpenCV download timed out")
                remaining -= len(block)
                if remaining < 0:
                    raise setup.FaceModelImportError("Die Modelldatei ist zu groß.")
                digest.update(block)
                target.write(block)
                received += len(block)
                progress("downloading", received, total)
            if remaining or digest.hexdigest() != OPENCV_SHA256[task]:
                raise setup.FaceModelImportError("Die Prüfung der OpenCV-Modelldateien ist fehlgeschlagen.")
            target.flush()
            os.fsync(target.fileno())


def install_opencv(progress, archive=None):
    from ..models.opencv_face import OpenCVFace

    root = _root() / "opencv"
    if root.is_symlink() or root.parent.is_symlink():
        raise OSError("Unsafe model directory")
    if archive is None and _installed():
        return model_status()
    root.mkdir(parents=True, exist_ok=True)
    bundle = root / f"bundle-{uuid4().hex}"
    bundle.mkdir(mode=0o700)
    published = False
    try:
        if archive is None:
            _download(bundle, progress)
        else:
            setup.copy_weight_pair(archive, bundle, "opencv", FILES, SIZES, OPENCV_SHA256)
        progress("verifying")
        OpenCVFace({task: bundle / name for task, name in FILES.items()})
        progress("installing")
        if not _installed():
            setup._sync_directory(bundle)
            setup._sync_directory(root)
            setup._write_marker(root / "active", bundle.name.encode("ascii"))
            published = True
            setup._sync_directory(root)
        return model_status()
    finally:
        if not published:
            shutil.rmtree(bundle, ignore_errors=True)
