"""Explicit, verified installation of the OpenCV pair and cleanup of verified legacy bundles."""

import os
import shutil
from threading import Lock
from uuid import uuid4

from ..models.model_catalog import OPENCV, OPENCV_SHA256
from . import face_model_setup as setup
from .model_download import download

FILES = {task: item.url.rsplit("/", 1)[1] for task, item in OPENCV.items()}
SIZES = {task: item.size for task, item in OPENCV.items()}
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
        "download_bytes": sum(SIZES.values()),
        "buffalo_installed": legacy,
        "active_model": "opencv",
        "selected_model": "opencv",
        "restart_required": False,
        "legacy_cleanup_available": any(setup.managed_legacy_bundles()),
    }


def _download(bundle, progress):
    total = sum(SIZES.values())
    received = 0
    for task, filename in FILES.items():
        progress("connecting", received, total)
        with (bundle / filename).open("xb") as target:
            download(OPENCV[task], target, lambda n, start=received: progress("downloading", start + n, total), 180)
            target.flush()
            os.fsync(target.fileno())
        received += SIZES[task]


def install_opencv(progress):
    from ..models.opencv_face import OpenCVFace

    root = _root() / "opencv"
    if root.is_symlink() or root.parent.is_symlink():
        raise OSError("Unsafe model directory")
    if _installed():
        return model_status()
    root.mkdir(parents=True, exist_ok=True)
    bundle = root / f"bundle-{uuid4().hex}"
    bundle.mkdir(mode=0o700)
    published = False
    try:
        _download(bundle, progress)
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
