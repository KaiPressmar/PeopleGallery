"""Identify legacy face models and maintain verified bundle metadata."""

import hashlib
import json
import logging
import os
import re
import stat
import tempfile
from pathlib import Path
from threading import Lock

from ..config import get_data_root
from ..models.embedding_space import PINNED_WEIGHT_SHA256

logger = logging.getLogger("face_manager.face_model")
BUFFALO_WEIGHTS = {"detection": "det_10g.onnx", "recognition": "w600k_r50.onnx"}
_BUFFALO_UNUSED = {"1k3d68.onnx", "2d106det.onnx", "genderage.onnx"}
_WEIGHT_BYTES = {"detection": 16_923_827, "recognition": 174_383_860}
_CHUNK = 1024 * 1024
_BUNDLE_NAME = re.compile(r"bundle-[a-f0-9]{32}")
_hash_lock = Lock()
_install_lock = Lock()


class FaceModelUnavailable(RuntimeError):
    """No supported local face model is available."""

    def __init__(self, message: str = "Richte die Gesichtserkennung unter „Einstellungen → Modelle und Suche“ ein."):
        super().__init__(message)


class ModelWeightsInvalid(FaceModelUnavailable):
    """Local files were present but did not pass verification."""


def weight_identity(info):
    return info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns, info.st_ctime_ns


def _hash_weight_file(path: Path) -> tuple[str, tuple]:
    with path.open("rb") as source:
        identity = weight_identity(os.fstat(source.fileno()))
        digest = hashlib.sha256()
        while block := source.read(_CHUNK):
            digest.update(block)
        if weight_identity(os.fstat(source.fileno())) != identity or weight_identity(path.stat()) != identity:
            raise OSError("Model weights changed while fingerprinting")
    return digest.hexdigest(), identity


def weight_sha256(path: Path) -> str:
    """Reuse the checksum only while the same local file is unchanged."""
    key = str(path.resolve())
    cache_file = get_data_root() / "model-weight-hashes.json"
    with _hash_lock:
        try:
            cache = json.loads(cache_file.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            cache = {}
        if not isinstance(cache, dict):
            cache = {}
        entry = cache.get(key)
        identity = list(weight_identity(path.stat()))
        if (
            isinstance(entry, dict)
            and entry.get("identity") == identity
            and isinstance(entry.get("sha256"), str)
            and re.fullmatch(r"[a-f0-9]{64}", entry["sha256"])
        ):
            return entry["sha256"]
        digest, hashed_identity = _hash_weight_file(path)
        # Keep the cache small and never rely on it for new downloads.
        cache = {name: value for name, value in cache.items() if isinstance(name, str) and Path(name).is_file()}
        cache[key] = {"identity": list(hashed_identity), "sha256": digest}
        try:
            _write_marker(cache_file, json.dumps(cache).encode("utf-8"))
        except OSError:
            logger.warning("Could not save the face model checksum cache")
        return digest


def _model_root() -> Path:
    return get_data_root() / "models" / "buffalo_l"


def _legacy_pack() -> Path:
    return Path.home() / ".insightface" / "models" / "buffalo_l"


def _published_pack(root: Path) -> Path | None:
    marker = root / "active"
    if root.is_symlink() or root.parent.is_symlink() or marker.is_symlink():
        return None
    try:
        if not marker.is_file():
            return None
        with marker.open("rb") as source:
            name = source.read(40).decode("ascii").strip()
    except (OSError, UnicodeError):
        return None
    if not _BUNDLE_NAME.fullmatch(name):
        return None
    bundle = root / name
    return bundle if bundle.is_dir() and not bundle.is_symlink() else None


def _validate_standard_weight(task: str, path: Path) -> None:
    try:
        if path.stat().st_size != _WEIGHT_BYTES[task] or weight_sha256(path) != PINNED_WEIGHT_SHA256[task]:
            raise ModelWeightsInvalid(
                "Die Dateien für die Gesichtserkennung sind nicht gültig. "
                "Installiere das Modell unter „Einstellungen → Modelle und Suche“ erneut."
            )
    except OSError as error:
        raise ModelWeightsInvalid("Die Dateien für die Gesichtserkennung sind nicht lesbar.") from error


def _verified_pack(directory: Path) -> dict[str, Path] | None:
    weights = {task: directory / file for task, file in BUFFALO_WEIGHTS.items()}
    if not all(path.is_file() for path in weights.values()):
        return None
    for task, path in weights.items():
        _validate_standard_weight(task, path)
    return weights


def _legacy_custom_files(directory: Path) -> tuple[Path, ...]:
    # Keep discovery for pre-existing user-supplied packs only. Known auxiliary models cannot serve either
    # of the two supported tasks.
    try:
        return tuple(
            sorted(path for path in directory.glob("*.onnx") if path.is_file() and path.name not in _BUFFALO_UNUSED)
        )
    except OSError:
        return ()


def resolve_face_model_weights() -> dict[str, Path] | tuple[Path, ...]:
    """Resolve a verified official pair, or discover an existing local custom pack."""
    published = _published_pack(_model_root())
    legacy = _legacy_pack()
    invalid = None
    for directory in (published, legacy):
        if directory is not None:
            try:
                weights = _verified_pack(directory)
            except ModelWeightsInvalid as error:
                invalid = error
            else:
                if weights is not None:
                    if directory == legacy and published is None:
                        candidates = _legacy_custom_files(legacy)
                        if any(path not in weights.values() for path in candidates):
                            return candidates
                    return weights
    if invalid is not None:
        raise invalid
    if published is None:
        candidates = _legacy_custom_files(legacy)
        if len(candidates) >= 2:
            for task, name in BUFFALO_WEIGHTS.items():
                standard_file = legacy / name
                if standard_file in candidates:
                    _validate_standard_weight(task, standard_file)
            return candidates
    raise FaceModelUnavailable()


def face_model_status() -> dict[str, bool]:
    try:
        resolve_face_model_weights()
    except FaceModelUnavailable:
        return {"installed": False}
    return {"installed": True}


def _write_marker(path: Path, content: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as file:
            temporary = Path(file.name)
            file.write(content)
            file.flush()
            os.fsync(file.fileno())
        temporary.replace(path)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def _sync_directory(path: Path) -> None:
    if not hasattr(os, "O_DIRECTORY"):
        return
    try:
        fd = os.open(path, os.O_RDONLY | os.O_DIRECTORY)
        try:
            os.fsync(fd)
        finally:
            os.close(fd)
    except OSError:
        logger.debug("The face model directory could not be synced", exc_info=True)


def _local_entry(path: Path):
    """Do not follow symbolic links, Windows junctions or other reparse points."""
    info = path.lstat()
    return not stat.S_ISLNK(info.st_mode) and not (
        getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT
    )


def managed_legacy_bundles():
    """Only complete, pinned packages in the app-owned layout qualify."""
    root = _model_root()
    try:
        if not _local_entry(root.parent) or not _local_entry(root):
            return
        entries = list(root.iterdir())
    except OSError:
        return
    for bundle in entries:
        try:
            if not _BUNDLE_NAME.fullmatch(bundle.name) or not _local_entry(bundle):
                continue
            files = list(bundle.iterdir())
            if {file.name for file in files} != set(BUFFALO_WEIGHTS.values()):
                continue
            if all(_local_entry(file) and file.stat().st_nlink == 1 for file in files) and _verified_pack(bundle):
                yield bundle
        except (OSError, ModelWeightsInvalid):
            continue


def remove_managed_legacy_bundles():
    """Use fresh digests for deletion, never remove arbitrary directory contents."""
    removed = 0
    with _install_lock:
        for bundle in managed_legacy_bundles():
            files = {task: bundle / name for task, name in BUFFALO_WEIGHTS.items()}
            if any(_hash_weight_file(path)[0] != PINNED_WEIGHT_SHA256[task] for task, path in files.items()):
                continue
            root = bundle.parent
            marker = root / "active"
            if _published_pack(root) == bundle and _local_entry(marker) and marker.stat().st_size == len(bundle.name):
                marker.unlink()
            for path in files.values():
                path.unlink()
            bundle.rmdir()
            _sync_directory(root)
            removed += 1
    return removed
