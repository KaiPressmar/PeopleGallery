"""Resumption, privacy boundaries and grouping of discovery evidence."""

import hashlib
import json
import tempfile
import threading
import time
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from PIL import Image, ImageDraw

from backend.db import schema
from backend.services import discovery_index as index, image_thumbnails


class DiscoveryIndexTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        for obj, key, target in [
            (schema, "DB_PATH", str(self.root / "library.sqlite")),
            (image_thumbnails, "get_data_root", lambda: self.root),
        ]:
            p = patch.object(obj, key, target)
            p.start()
            self.addCleanup(p.stop)
        schema.init_db(scan_sources=False)
        self.epoch = 1
        self.lock = threading.RLock()
        self.worker = self.create_worker()

    def create_worker(self):
        return index.DiscoveryIndex(generation=lambda: self.epoch, write_lock=self.lock)

    def store(self, i, *, missing=False, motion=False, brightness=0):
        name = f"IMG_{i:04d}." + ("MOV" if motion else "png")
        path = self.root / name
        image = Image.new("RGB", (96, 96), (10 + brightness, 80, 40))
        ImageDraw.Draw(image).rectangle((10, 20, 60, 55), fill=(240, 240, 240))
        image.save(path, "PNG")
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        if missing:
            path.unlink()
        with closing(schema.get_conn()) as conn, conn:
            conn.execute(
                """INSERT INTO image(id,directory,path,filename,content_hash,media_type,captured_at)
                VALUES (?,?,?,?,?,?,?)""",
                (
                    i,
                    str(self.root),
                    str(path),
                    name,
                    digest,
                    "video" if motion else "photo",
                    f"2025-02-01T10:00:0{i % 10}",
                ),
            )
            conn.execute(
                "INSERT INTO image_location(image_id,path,directory,filename) VALUES(?,?,?,?)",
                (i, str(path), str(self.root), name),
            )
        return path

    def rows(self):
        with closing(schema.get_conn()) as conn:
            return [dict(row) for row in conn.execute("SELECT * FROM discovery_index ORDER BY image_id")]

    def drain(self):
        for _ in range(25):
            if not self.worker.step(limit=1):
                return
        self.fail("Worker did not reach idle")

    def test_stack_across_batches_pause_restart_split_and_removal(self):
        self.store(1)
        self.store(2, brightness=8)
        self.store(3, brightness=5)
        with closing(schema.get_conn()) as conn, conn:
            conn.execute("UPDATE image SET visual_hash='equal' WHERE id IN (1,3)")
        self.assertTrue(self.worker.step(limit=1))
        self.worker.set_paused(True)
        self.worker = self.create_worker()
        self.assertTrue(self.worker.status()["paused"])
        self.assertFalse(self.worker.step())
        self.assertEqual(self.worker.status()["processed"], 1)
        self.worker.set_paused(False)
        self.drain()
        rows = self.rows()
        self.assertEqual([x["stack"] for x in rows], [1, 1, 1])
        self.assertEqual([x["stack_kind"] for x in rows], ["burst", "burst", "copy"])
        self.assertEqual(self.worker.status()["unavailable"], 0)
        with closing(schema.get_conn()) as conn, conn:
            conn.execute("INSERT INTO discovery_choice(image_id,split,preference) VALUES(1,1,1)")
        self.drain()
        self.assertEqual([x["stack"] for x in self.rows()], [1, 2, 2])
        with closing(schema.get_conn()) as conn, conn:
            conn.execute("DELETE FROM image WHERE id=2")
        self.drain()
        self.assertEqual([x["stack"] for x in self.rows()], [1, 3])

    def test_offline_retry_and_changed_inputs(self):
        self.store(1, missing=True)
        self.drain()
        self.assertEqual(self.worker.status()["unavailable"], 1)
        with patch.object(index, "warm_missing_image_thumbnails") as warm:
            self.worker = self.create_worker()
            self.drain()
            warm.assert_not_called()
            self.worker.wake(retry=True)
            self.drain()
            warm.assert_called_once()
        with closing(schema.get_conn()) as conn, conn:
            conn.execute("UPDATE image_location SET filename='Screenshot_1234.png'")
            conn.execute("UPDATE image SET content_hash='new'")
        self.assertEqual(self.worker.status()["processed"], 0)
        self.drain()
        self.assertIn("screenshot", json.loads(self.rows()[0]["kinds"]))
        self.assertEqual(self.rows()[0]["content_hash"], "new")

    def test_index_does_not_publish_across_restore_or_changed_inputs(self):
        self.store(1)

        def swap(row, generation):
            self.epoch += 1

        with patch.object(self.worker, "_prepare", side_effect=swap):
            self.worker.step()
        self.assertEqual(self.rows(), [])

        def edit(row, generation):
            with closing(schema.get_conn()) as conn, conn:
                conn.execute("UPDATE image SET content_hash='other'")

        with patch.object(self.worker, "_prepare", side_effect=edit):
            self.worker.step()
        self.assertEqual(self.rows(), [])

    def test_late_motion_companion_and_delete(self):
        self.store(1)
        with patch.object(index, "content_identifier", return_value=b"same-id") as identifier:
            self.drain()
            identifier.assert_not_called()
            self.store(2, motion=True, brightness=1)
            self.drain()
            self.assertIn("live", json.loads(self.rows()[0]["kinds"]))
            with closing(schema.get_conn()) as conn, conn:
                conn.execute("DELETE FROM image WHERE id=2")
            self.drain()
            self.assertNotIn("live", json.loads(self.rows()[0]["kinds"]))

    def test_thread_start_stop_and_import_wakeup(self):
        self.worker.start()
        self.addCleanup(self.worker.stop)
        self.store(1)
        self.worker.wake()
        deadline = time.monotonic() + 6
        while not self.rows() and time.monotonic() < deadline:
            time.sleep(0.025)
        self.assertEqual(len(self.rows()), 1)
        self.assertTrue(self.worker.stop())

    def test_removed_location_does_not_make_a_visible_photo_look_stacked(self):
        self.store(1)
        self.store(2, brightness=8)
        self.drain()
        with closing(schema.get_conn()) as conn, conn:
            conn.execute("DELETE FROM image_location WHERE image_id=2")
            self.assertEqual(
                conn.execute(f"SELECT {index._STACK_KIND} FROM discovery_index d WHERE image_id=1").fetchone()[0], ""
            )
        self.drain()
        self.assertEqual(len(self.rows()), 1)
        self.assertEqual(self.rows()[0]["stack_kind"], "")
