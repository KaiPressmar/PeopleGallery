"""Regression tests for phone still-image decoding and motion companions."""

from base64 import b64decode
from io import BytesIO
import os
from pathlib import Path
import tempfile
import unittest

from PIL import Image

from backend.services.decode_workers import decode_file
from backend.services.photo_delivery import browser_photo_response
from backend.services.photo_formats import SUPPORTED_PHOTO_SUFFIXES

# Synthetic blue 32x24 HEVC still. The packaged decoder intentionally lacks an encoder.
_BLUE = b64decode(
    "AAAAHGZ0eXBoZWljAAAAAG1pZjFoZWljbWlhZgAAAXxtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAA"
    "ACJpbG9jAAAAAERAAAEAAQAAAAABoAABAAAAAAAAADYAAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABodmMxAAAAAA5waXRt"
    "AAAAAAABAAAA/GlwcnAAAADcaXBjbwAAAHVodmNDAQNwAAAAkAAAAAAAHvAA/P34+AAADwNgAAEAGEABDAH//wNwAAADAJAAAAMA"
    "AAMAHroCQGEAAQApQgEBA3AAAAMAkAAAAwAAAwAeoCCBBZbqrprm4CGgwIAAAAyAAAADAIRiAAEABkQBwXPBiQAAABNjb2xybmNs"
    "eAABAA0ABoAAAAAUaXNwZQAAAAAAAABAAAAAQAAAAChjbGFwAAAAIAAAAAEAAAAYAAAAAf///+AAAAAC////2AAAAAIAAAAQcGl4"
    "aQAAAAADCAgIAAAAGGlwbWEAAAAAAAAAAQABBYECAwWEAAAAPm1kYXQAAAAyKAGvBPIWhzRxZNLf/cr/8j+Ljf/+DRQSbVCOz9BS"
    "xGAmv3XroGTEzROpbNAoK6inXqY="
)


class PhoneFormats(unittest.TestCase):
    def test_import_and_browser_preview_leave_the_primary_still_intact(self):
        for suffix in (".HEIC", ".heif"):
            with self.subTest(suffix=suffix), tempfile.TemporaryDirectory() as folder:
                path = Path(folder) / ("photo" + suffix)
                self.assertIn(path.suffix.lower(), SUPPORTED_PHOTO_SUFFIXES)
                path.write_bytes(_BLUE)
                pixels, geometry, _ = decode_file(path, describe=True)
                self.assertEqual(geometry, (1, 32, 24))
                self.assertEqual(pixels.shape, (24, 32, 3))
                self.assertGreater(int(pixels[0, 0, 2]), 170)
                with path.open("rb") as source:
                    preview = browser_photo_response(path, source, os.fstat(source.fileno()))
                    self.assertEqual(preview.media_type, "image/jpeg")
                    with Image.open(BytesIO(preview.body)) as rendered:
                        self.assertEqual(rendered.size, (32, 24))
                self.assertEqual(path.read_bytes(), _BLUE)

    def test_motion_companions_require_matching_apple_content_ids(self):
        from backend.services.live_photo import paired_ids

        def atom(key, content):
            return (8 + len(content)).to_bytes(4, "big") + key + content

        identifier = b"12345678-4321-4321-4321-1234567890AB"
        import struct

        note = b"Apple iOS\0\0\x01MM" + struct.pack(">HHHII", 1, 17, 2, 37, 32) + b"\0" * 4 + identifier + b"\0"
        keys = atom(
            b"keys",
            struct.pack(">II", 0, 2)
            + atom(b"mdta", b"com.apple.quicktime.model")
            + atom(b"mdta", b"com.apple.quicktime.content.identifier"),
        )
        data = atom(b"data", struct.pack(">II", 1, 0) + identifier.lower())
        items = atom(b"ilst", atom(struct.pack(">I", 2), data))
        movie = atom(b"mdat", b"x" * 5000) + atom(b"moov", atom(b"meta", keys + items))
        with tempfile.TemporaryDirectory() as folder:
            assets = []
            for idx, (name, payload) in enumerate(
                (
                    ("original.heic", b"x" * 300000 + note),
                    ("renamed.MOV", movie),
                    ("renamed.jpg", note.replace(identifier, b"1" * 36)),
                    ("original.MOV", movie[:-2]),
                    ("video.mov", movie.replace(b"identifier", b"irrelevant")),
                    ("photo.jpeg", note.replace(identifier, b"12345678-4321-4321-4321-123456789012")),
                    ("wrong.jpg", note.replace(b"Apple", b"Other")),
                )
            ):
                path = Path(folder) / name
                path.write_bytes(payload)
                assets.append((idx, str(path)))
            self.assertEqual(paired_ids(assets), {0, 1})
            self.assertEqual(paired_ids(assets[1:]), set())
            self.assertEqual(paired_ids([(9, folder), (10, str(Path(folder) / "gone.mov"))]), set())
