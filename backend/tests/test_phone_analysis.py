import tempfile
import unittest
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

from backend.services.phone_analysis import analyze, highlights


def photo(number, **attrs):
    return {"id": number, "directory": "DCIM", "filename": f"IMG_{number:04}.jpg", **attrs}


class PhoneAnalysisTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.directory = Path(directory.name)

    def store(self, image, name):
        path = self.directory / f"{name}.png"
        image.save(path)
        return str(path)

    def frame(self, number, change=0, **attrs):
        image = Image.new("L", (96, 96), 32 + change)
        ImageDraw.Draw(image).rectangle((16, 16, 72, 72), fill=210 + change)
        return photo(number, thumbnail=self.store(image, number), **attrs)

    def test_metadata_with_missing_or_invalid_thumbnails(self):
        bad = self.directory / "broken.jpg"
        bad.write_bytes(b"invalid")
        rows = [
            photo(1, filename="Screenshot_2025.png", width=1080, height=2400),
            photo(2, filename="IMG-20250401-WA0031.jpg", width=240, height=320),
            photo(3, filename="Rechnung-25.jpg", thumbnail=str(bad)),
            photo(4, directory=r"C:\Phone\WhatsApp Images\Screenshots"),
            photo(5, filename="chattySignal.jpg", thumbnail=str(self.directory / "missing")),
        ]
        analyze(rows)
        self.assertEqual(
            [r["kinds"] for r in rows],
            [["portrait", "screenshot"], ["chat", "lowres", "portrait"], ["document"], ["chat", "screenshot"], []],
        )
        self.assertEqual([r["stack"] for r in rows], [1, 2, 3, 4, 5])

    def test_quality_signals_and_flat_frames(self):
        paper = Image.new("L", (96, 96), 252)
        for y in range(10, 90, 8):
            ImageDraw.Draw(paper).rectangle((12, y, 65, y + 1), fill=30)
        sharp = self.frame(1)
        with Image.open(sharp["thumbnail"]) as source:
            soft = source.filter(ImageFilter.GaussianBlur(radius=6))
        rows = [
            sharp,
            photo(2, thumbnail=self.store(soft, 2)),
            photo(3, thumbnail=self.store(paper, 3)),
            photo(4, thumbnail=self.store(Image.new("L", (96, 96), 245), 4)),
            photo(5, thumbnail=self.store(Image.new("L", (96, 96), 244), 5)),
            photo(6, thumbnail=self.store(Image.new("L", (96, 96), 15), 6)),
        ]
        analyze(rows)
        self.assertGreater(rows[0]["quality"], rows[1]["quality"])
        self.assertIn("blurry", rows[1]["kinds"])
        self.assertIn("document", rows[2]["kinds"])
        self.assertEqual(rows[3]["kinds"], ["bright"])
        self.assertEqual(rows[-1]["kinds"], ["dark"])
        self.assertEqual(rows[3]["stack"], 4)
        self.assertEqual(rows[4]["stack"], 5)
        self.assertTrue(all(0 <= row["quality"] <= 1 for row in rows))

    def test_burst_needs_matching_source_time_and_appearance_and_never_chains(self):
        rows = [
            self.frame(1, captured="2026-01-01T10:00:00"),
            self.frame(2, change=10, captured="2026-01-01T10:00:02", favorite=True),
            self.frame(3, change=20, captured="2026-01-01T10:00:04"),
            self.frame(4, change=-8, captured="2026-01-01T10:00:01", directory="other"),
            self.frame(5, change=40, captured="2026-01-01T10:00:01"),
        ]
        analyze(rows)
        self.assertEqual([r["stack"] for r in rows], [2, 2, 3, 4, 5])
        self.assertEqual([r["stack_kind"] for r in rows], ["burst", "burst", "", "", ""])
        rows.reverse()
        analyze(rows)
        self.assertEqual([r["stack"] for r in rows], [5, 4, 3, 2, 2])

    def test_documents_and_screenshots_require_exact_identity(self):
        rows = [
            self.frame(1, filename="ticket.jpg", content_hash="x"),
            self.frame(2, filename="Screenshot.png"),
            self.frame(3, filename="receipt.png", content_hash="x"),
            self.frame(4),
        ]
        analyze(rows)
        self.assertEqual([r["stack"] for r in rows], [1, 2, 1, 4])
        self.assertEqual([r["stack_kind"] for r in rows], ["copy", "", "copy", ""])

    def test_exact_copies_variants_split_and_ranking(self):
        rows = [
            photo(1, content_hash="x", favorite=True),
            photo(2, content_hash="x", preferred=True),
            photo(3, content_hash="x", split=True),
            self.frame(4, preferred=True, dismissed=True),
            self.frame(5, change=2, directory="other"),
        ]
        analyze(rows)
        self.assertEqual([r["stack"] for r in rows], [2, 2, 3, 5, 5])
        self.assertEqual([r["stack_kind"] for r in rows], ["copy", "copy", "", "variant", "variant"])
        self.assertEqual(highlights(rows, 10), [2, 5, 3])
        self.assertEqual(highlights(rows[3:4], 1), [])
        self.assertEqual(highlights(rows[:1], 1), [1])

    def test_highlights_spread_over_days_respect_choices_and_use_affinity(self):
        rows = [
            photo(1, captured="2025-02-01T12:23"),
            photo(2, captured="2025-02-01T12:24", affinity=0.1),
            photo(3, captured="2025-02-02T10:20"),
            photo(4, captured="2025-02-03T11:23", filename="Screenshot.png"),
        ]
        analyze(rows)
        self.assertEqual(highlights(rows, 2), [2, 3])
        rows[-1]["favorite"] = True
        rows[0]["preferred"] = True
        self.assertEqual(highlights(rows, 2), [1, 4])
        self.assertEqual(highlights(rows, 0), [])
