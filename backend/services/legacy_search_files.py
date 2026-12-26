"""Recognize only the retired derived search files owned by this application."""

import hashlib
import sqlite3
import stat
from contextlib import closing
from functools import lru_cache
from pathlib import Path

_MOBILE = Path("visual-model") / "mobilenet-v2-imagenet1k-v1-v1"
_MOBILE_DIGESTS = {
    "mobilenet.onnx": "938f8b9e15dd244dadd2554728e61fff535e269039f7ebc58236a628785170c7",
    "mobilenet.weights": "f4ede024d279a97be741244117d0ce1c52061ca0942aa7e9cdaa5666c2c737b5",
}
_WAL_INDEX_VERSION = 3_007_000
_INDEXES = ("visual-search.sqlite", "semantic-search.sqlite")


def _identity(root: Path, relative: Path):
    path = root
    for part in relative.parts:
        path /= part
        info = path.lstat()
        if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT:
            return None
    if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
        return None
    return info.st_size, info.st_dev, info.st_ino, info.st_mtime_ns, info.st_ctime_ns


@lru_cache(maxsize=16)
def _recognized(path: Path, identity: tuple) -> bool:
    # Cache only while the file retains its on-disk identity. Never open an
    # old database for writing, even to checkpoint it during discovery.
    if path.name in _MOBILE_DIGESTS:
        if identity[0] > 16 * 1024 * 1024:
            return False
        return hashlib.sha256(path.read_bytes()).hexdigest() == _MOBILE_DIGESTS[path.name]
    with closing(sqlite3.connect(path.as_uri() + "?mode=ro&immutable=1", uri=True)) as conn:
        tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        return tables <= {"photo_vector", "photo_fingerprint", "photo_index_checkpoint"} and [
            r[1] for r in conn.execute("PRAGMA table_info(photo_vector)")
        ] == ["image_id", "content_hash", "encoder_version", "vector", "retry_after"]


def legacy_files(root: Path) -> dict[Path, tuple]:
    """Never include settings, user-provided archives, backups or the active SigLIP weights."""
    files = {}
    for relative in [*(Path(name) for name in _INDEXES), *(_MOBILE / name for name in _MOBILE_DIGESTS)]:
        try:
            identity = _identity(root, relative)
            if identity and _recognized(root.absolute() / relative, identity):
                files[relative] = identity
        except (OSError, sqlite3.Error):
            continue
    return files


def _close_old_index(root: Path, relative: Path) -> None:
    # A previous read-only connection can leave an empty WAL and a shared
    # memory file behind. Let SQLite retire these under its own exclusive lock.
    # An unexpected sidecar or uncheckpointed write requires manual inspection.
    for suffix in ("-wal", "-shm", "-journal"):
        sidecar = Path(relative.name + suffix)
        try:
            identity = _identity(root, sidecar)
        except FileNotFoundError:
            continue
        if not identity or suffix == "-journal" or (suffix == "-wal" and identity[0]):
            raise OSError("Unrecognized or active old index sidecar")
        if suffix == "-shm":
            with (root / sidecar).open("rb") as stream:
                header = stream.read(4)
            if identity[0] % 32768 or header not in (
                _WAL_INDEX_VERSION.to_bytes(4, "little"),
                _WAL_INDEX_VERSION.to_bytes(4, "big"),
            ):
                raise OSError("Unrecognized index shared memory")
    try:
        uri = (root / relative).absolute().as_uri() + "?mode=rw"
        with closing(sqlite3.connect(uri, uri=True, timeout=0.25)) as conn:
            conn.execute("PRAGMA locking_mode=EXCLUSIVE")
            conn.execute("BEGIN EXCLUSIVE")
            conn.rollback()
    except sqlite3.Error as error:
        raise OSError("Old index may still be open") from error


def remove_legacy_files(root: Path, files: dict[Path, tuple]) -> None:
    for relative, expected in files.items():
        if relative.name in _INDEXES and _identity(root, relative) == expected:
            _close_old_index(root, relative)
        if _identity(root, relative) != expected:
            raise OSError("Old search file changed")
        (root / relative).unlink()


def previous_features(root: Path, pending, version: str, vector_limit: int, raster_size: int):
    """Read one bounded batch from old caches. Never import MobileNet vectors or checkpoints."""
    expected = {image_id: digest for image_id, digest, _ in pending}
    placeholders = ",".join("?" for _ in expected)

    def read(name, table, column, predicate, parameters):
        relative = Path(name)
        try:
            path = root.absolute() / relative
            identity = _identity(root, relative)
            if not identity or not _recognized(path, identity):
                return {}
            # Only read a stable main file. A missing or unreadable cache is a cache miss.
            if any(
                path.with_name(path.name + suffix).is_file() and path.with_name(path.name + suffix).stat().st_size
                for suffix in ("-wal", "-journal")
            ):
                return {}
            with closing(sqlite3.connect(path.as_uri() + "?mode=ro&immutable=1", uri=True)) as conn:
                rows = conn.execute(
                    f"""
                    SELECT image_id, content_hash, {column} FROM {table}
                    WHERE image_id IN ({placeholders}) AND retry_after IS NULL
                    AND typeof({column})='blob' AND {predicate}
                """,
                    (*expected, *parameters),
                )
                return {key: value for key, digest, value in rows if expected.get(key) == digest}
        except (OSError, sqlite3.Error):
            return {}

    vectors = read(
        "semantic-search.sqlite",
        "photo_vector",
        "vector",
        "encoder_version=? AND length(vector) BETWEEN 1 AND ?",
        (version, vector_limit),
    )
    if not vectors:
        return {}
    rasters = read("visual-search.sqlite", "photo_fingerprint", "raster", "length(raster) IN (0, ?)", (raster_size,))
    return {key: (value, rasters.get(key)) for key, value in vectors.items()}
