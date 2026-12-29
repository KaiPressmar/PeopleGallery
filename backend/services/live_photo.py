"""Recognize Apple's motion companions without merging or changing either asset."""

from collections.abc import Iterable
import os
from pathlib import Path
import re
import stat
from struct import unpack_from
from typing import BinaryIO

from .filesystem_paths import filesystem_path
from .video_decode import _find_movie_atom

_STILLS = {".heic", ".heif", ".jpg", ".jpeg", ".jfif"}
_APPLE = b"Apple iOS\x00\x00\x01MM"
_CONTENT_KEY = b"com.apple.quicktime.content.identifier"
_IDENTIFIER = re.compile(rb"[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}", re.I)
_WINDOW = 256 * 1024


def _still_identifier(source: BinaryIO, size: int) -> bytes | None:
    # MakerNote tag 17 is an ASCII UUID with offsets relative to the Apple
    # header. HEIC metadata may follow the primary image. Bound both reads
    # rather than decoding all the image data to inspect an optional hint.
    for offset in (0, max(0, size - _WINDOW)):
        source.seek(offset)
        chunk = source.read(_WINDOW)
        start = chunk.find(_APPLE)
        if start >= 0 and start + 16 <= len(chunk):
            count = int.from_bytes(chunk[start + 14 : start + 16], "big")
            for pos in range(start + 16, min(start + 16 + 12 * count, len(chunk) - 11), 12):
                tag, kind, length, location = unpack_from(">HHII", chunk, pos)
                if tag == 17 and kind == 2 and length in (36, 37):
                    return chunk[start + location : start + location + length].rstrip(b"\0")
        if size <= _WINDOW:
            break
    return None


def _movie_identifier(source: BinaryIO, size: int) -> bytes | None:
    # QuickTime mdta stores key names separately from the 1-based ilst items.
    movie = _find_movie_atom(source, 0, size, b"moov")
    meta = movie and _find_movie_atom(source, *movie, b"meta")
    if not meta:
        return None
    keys = _find_movie_atom(source, *meta, b"keys")
    items = _find_movie_atom(source, *meta, b"ilst")
    if not keys or not items or not 8 <= keys[1] - keys[0] <= _WINDOW:
        return None
    source.seek(keys[0])
    table = source.read(keys[1] - keys[0])
    pos = 8
    for index in range(1, int.from_bytes(table[4:8], "big") + 1):
        length = int.from_bytes(table[pos : pos + 4], "big")
        if length < 8 or pos + length > len(table):
            break
        if table[pos + 4 : pos + length] == b"mdta" + _CONTENT_KEY:
            item = _find_movie_atom(source, *items, index.to_bytes(4, "big"))
            data = item and _find_movie_atom(source, *item, b"data")
            if data and data[1] - data[0] in (44, 45):
                source.seek(data[0] + 8)
                return source.read(data[1] - data[0] - 8).rstrip(b"\0")
            break
        pos += length
    return None


def content_identifier(path: str) -> bytes | None:
    """Read the Apple content identifier without decoding the image or video."""
    suffix = Path(path).suffix.lower()
    motion = suffix == ".mov"
    if not motion and suffix not in _STILLS:
        return None
    local = filesystem_path(path)
    if not stat.S_ISREG(os.stat(local).st_mode):
        return None
    with open(local, "rb") as source:
        size = os.fstat(source.fileno()).st_size
        identifier = (_movie_identifier if motion else _still_identifier)(source, size)
    return identifier.lower() if identifier and _IDENTIFIER.fullmatch(identifier) else None


def paired_ids(items: Iterable[tuple[int, str]]) -> set[int]:
    """Return both halves of matching Live Photos among the supplied local candidates."""
    by_kind: dict[bool, dict[bytes, set[int]]] = {True: {}, False: {}}
    for image_id, path in items:
        try:
            identifier = content_identifier(path)
        except (OSError, ValueError, OverflowError):
            continue
        if identifier:
            by_kind[Path(path).suffix.lower() == ".mov"].setdefault(identifier, set()).add(image_id)
    return {
        image_id
        for key in by_kind[True].keys() & by_kind[False].keys()
        for image_id in by_kind[True][key] | by_kind[False][key]
    }
