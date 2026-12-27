"""Maintenance stays bounded, local and scoped to the current library."""

from contextlib import closing
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock, patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.api.local_health import create_local_health_router
from backend.db import schema
from backend.services import local_health as health, preview_cache_budget as previews
from backend.services.library_epoch import get_library_epoch, invalidate_library_epoch


class LocalHealthTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.db = self.root / "private.sqlite"
        self.replace(schema, "DB_PATH", str(self.db))
        schema.init_db(scan_sources=False)
        self.signals = self.replace(health, "collect_signals", Mock(return_value={"imports": "/private.jpg"}))
        self.replace(health, "preview_health", lambda: "ok")
        self.library = Mock()
        self.worker = health.LocalHealthWorker(self.library, Mock(return_value=True), Mock())

    def replace(self, module, name, value):
        mocked = patch.object(module, name, value)
        self.addCleanup(mocked.stop)
        return mocked.start()

    def insert(self, count=1):
        with closing(schema.get_conn()) as conn, conn:
            conn.execute("INSERT INTO image(id,path,directory,filename) VALUES(1,'/private.jpg','/','private.jpg')")
            conn.executemany(
                """INSERT INTO image_location(image_id,path,directory,filename,search_filename_key,search_path_key)
                   VALUES (1,?,'/','Straße.JPG','wrong',NULL)""",
                [(f"/{n}/Straße.JPG",) for n in range(count)],
            )

    def checks(self):
        return self.worker.snapshot(get_library_epoch())["checks"]

    def test_idle_bounded_repair_and_repeat(self):
        self.insert(33)
        self.worker._ready.return_value = False
        self.worker.tick()
        self.signals.assert_not_called()
        self.worker._ready.return_value = True
        self.worker.tick()
        self.assertEqual(self.checks()["search"], "checking")
        with closing(schema.get_conn()) as conn:
            self.assertEqual(
                conn.execute("SELECT COUNT(*) FROM image_location WHERE search_path_key IS NULL").fetchone()[0], 1
            )
            self.worker.tick()
            self.assertEqual(self.checks()["search"], "repaired")
            self.assertEqual(
                tuple(
                    conn.execute(
                        "SELECT filename,search_filename_key,search_path_key FROM image_location WHERE id=33"
                    ).fetchone()
                ),
                ("Straße.JPG", "strasse.jpg", "/32/strasse.jpg"),
            )
        self.worker._pass.next_scan = 0
        self.worker.tick()
        self.assertEqual(self.worker._invalidate.call_count, 2)
        self.assertEqual(self.checks()["search"], "ok")
        self.assertEqual(self.library.start_read.call_count, self.library.finish_read.call_count)

    def test_incompatible_library_and_stop_before_write(self):
        self.insert()
        with patch.object(schema, "SCHEMA_VERSION", -1):
            self.worker.tick()
        self.assertEqual(self.checks()["database"], "attention")
        self.worker._pass.next_scan = self.worker._pass.next_signals = 0
        self.signals.side_effect = lambda: self.worker.request_stop() or {}
        self.worker.tick()
        self.worker._invalidate.assert_not_called()
        self.assertEqual(self.checks()["database"], "attention")

    def test_bad_rows_do_not_block_remaining_checks(self):
        self.insert(4)
        with closing(schema.get_conn()) as conn, conn:
            conn.execute("UPDATE image_location SET filename=x'ff' WHERE id=1")
            conn.execute("UPDATE image_location SET filename=CAST(x'ff' AS TEXT) WHERE id=2")
            conn.execute("UPDATE image_location SET filename=? WHERE id=3", ("a" * 5000,))
        self.worker.tick()
        self.assertEqual(self.checks()["search"], "attention")
        with closing(schema.get_conn()) as conn:
            self.assertEqual(
                [row[0] for row in conn.execute("SELECT search_filename_key FROM image_location ORDER BY id")],
                ["wrong"] * 3 + ["strasse.jpg"],
            )

    def test_concurrent_edit_not_overwritten(self):
        self.insert()

        def edit():
            with closing(schema.get_conn()) as conn, conn:
                conn.execute("UPDATE image_location SET filename='new',search_filename_key='new'")
            return {}

        self.worker._ready.side_effect = [True, True]
        self.signals.side_effect = edit
        self.worker.tick()
        self.worker._invalidate.assert_not_called()
        with closing(schema.get_conn()) as conn:
            self.assertEqual(conn.execute("SELECT search_filename_key FROM image_location").fetchone()[0], "new")

    def test_replacement_before_write_discards_work(self):
        self.insert()
        self.signals.side_effect = lambda: invalidate_library_epoch() or {}
        self.worker.tick()
        self.worker._invalidate.assert_not_called()
        self.assertIsNone(self.worker.snapshot(get_library_epoch())["checked_at"])
        with closing(schema.get_conn()) as conn:
            self.assertEqual(conn.execute("SELECT search_filename_key FROM image_location").fetchone()[0], "wrong")

    def test_busy_retries_and_missing_database_is_never_created(self):
        self.insert()
        with closing(schema.get_conn()) as conn:
            conn.execute("BEGIN IMMEDIATE")
            self.worker.tick()
            self.assertEqual(self.checks()["database"], "unknown")
        self.worker._pass.next_scan = 0
        self.worker.tick()
        self.assertEqual(self.checks()["search"], "repaired")
        with patch.object(schema, "DB_PATH", str(self.root / "missing")):
            self.worker._pass.next_scan = 0
            self.worker.tick()
            self.assertEqual(self.checks()["database"], "attention")
            self.assertFalse((self.root / "missing").exists())

    def test_route_is_passive_and_excludes_private_data(self):
        app = FastAPI()
        app.include_router(create_local_health_router(self.worker, "1.0"))
        client = TestClient(app)
        url = "/api/maintenance/local-health"
        self.assertIsNone(client.get(url).json()["checked_at"])
        self.signals.assert_not_called()
        self.worker.tick()
        response = client.get(url)
        self.assertEqual(response.headers["cache-control"], "no-store")
        self.assertNotIn("private", response.text)
        self.assertEqual(response.json()["checks"]["imports"], "unknown")
        self.signals.assert_called_once()
        invalidate_library_epoch()
        self.assertIsNone(client.get(url).json()["checked_at"])
        self.worker.start()
        self.assertTrue(self.worker.stop())

    def test_cache_policy_and_retry(self):
        self.replace(previews, "get_data_root", lambda: self.root)
        root = self.root / "thumbnails"
        self.addCleanup(previews._cleanup_result.pop, root, None)
        self.addCleanup(previews._last_completed.pop, root, None)
        with patch.object(previews, "_policy_locked") as policy, patch.object(previews, "_schedule_locked") as schedule:
            policy.return_value = None, None, True
            self.assertEqual(previews.preview_health(), "attention")
            policy.return_value = None, None, False
            self.assertEqual(previews.preview_health(), "ok")
            policy.return_value = 128, None, False
            with (
                patch.object(previews, "prune_preview_cache", side_effect=OSError()),
                self.assertLogs(previews.logger, level="ERROR"),
            ):
                previews._sweep(root)
            self.assertEqual(previews.preview_health(), "attention")
            schedule.assert_not_called()
            previews._last_completed[root] -= 301
            previews.preview_health()
            schedule.assert_called_once_with(root)
            with patch.object(previews, "prune_preview_cache", return_value=(1, 0)):
                previews._sweep(root)
            self.assertEqual(previews.preview_health(), "repaired")
            previews._last_completed[root] -= 1801
            self.assertEqual(previews.preview_health(), "ok")
            policy.return_value = 256, "changed", False
            self.assertEqual(previews.preview_health(), "unknown")
