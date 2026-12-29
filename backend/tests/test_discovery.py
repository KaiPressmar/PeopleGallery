import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException, Response

from backend.api.discovery import Choice, Saved, DiscoveryQuery, create_discovery_router
from backend.db import schema


class DiscoveryTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        db = patch.object(schema, "DB_PATH", str(Path(folder.name) / "library.sqlite"))
        db.start()
        self.addCleanup(db.stop)
        schema.init_db(scan_sources=False)
        self.routes = {route.name: route.endpoint for route in create_discovery_router().routes}
        with closing(schema.get_conn()) as conn, conn:
            for i, name in enumerate(["Lea Max.jpg", "Screenshot_123.png", "Ticket.jpg"], 1):
                conn.execute(
                    "INSERT INTO image(id,path,directory,filename,captured_at) VALUES (?,?,?,?,?)",
                    (i, "/test/" + name, "/test", name, "2025-07-14T14:00:00" if i != 3 else None),
                )
                conn.execute(
                    "INSERT INTO image_location(image_id,path,directory,filename) VALUES(?,?,?,?)",
                    (i, "/test/" + name, "/test", name),
                )
            conn.execute(
                "INSERT INTO import_job(id,folder_path,status,created_at,finished_at,queue_order) VALUES('batch','/test','completed','2025','2025',1)"
            )
            conn.execute("INSERT INTO import_photo(image_id,job_id) VALUES(3,'batch')")
        self.epoch = self.search()["library_id"]

    def search(self, **kwargs):
        return self.routes["search"](DiscoveryQuery(**kwargs), Response())

    def change(self, action):
        self.routes["choice"](Choice(library_id=self.epoch, id=2, action=action, signals=["screenshot"]))

    def test_scopes_and_language(self):
        for text in ["Lea und Max Sommer 2025 ohne Screenshots", "Lea and Max summer 2025 without screenshots"]:
            self.assertEqual([r["id"] for r in self.search(text=text)["photos"]], [1])
        self.assertEqual(self.search(scope="import", include=["document", "undated"])["photos"][0]["id"], 3)
        self.assertEqual(self.search(include=["screenshot"], exclude=["screenshot"])["photos"], [])
        self.assertEqual(self.search(offset=2)["scanned"], 1)

    def test_personalization_and_reversal(self):
        self.change("prefer")
        self.assertEqual(self.search(scope="highlights", count=1)["photos"][0]["id"], 2)
        self.change("dismiss")
        self.assertEqual(len(self.search(scope="highlights", personalized=False)["photos"]), 2)
        self.change("personal")
        self.assertEqual(self.search(include=["screenshot"])["photos"], [])
        self.change("reset")
        self.assertEqual(len(self.search(include=["screenshot"])["photos"]), 1)
        self.assertEqual(self.search()["reviewed"], 0)
        with self.assertRaises(HTTPException) as stale:
            self.routes["choice"](Choice(library_id="wrong", id=2, action="prefer"))
        self.assertEqual(stale.exception.status_code, 409)

    def test_subject_only_ranks_eligible_items(self):
        from unittest.mock import Mock

        semantic = Mock(enabled=True)
        semantic.search_text.return_value = {"items": [{"id": 2}, {"id": 1}]}
        search = next(route.endpoint for route in create_discovery_router(semantic).routes if route.name == "search")
        result = search(DiscoveryQuery(subject="am See", exclude=["screenshot"]), Response())
        semantic.search_text.assert_called_once_with("am See", limit=200, eligible_ids={1, 3})
        self.assertEqual([row["id"] for row in result["photos"]], [1])

    def test_smart_search_and_private_ocr(self):
        payload = {"library_id": self.epoch, "query": {"text": "summer", "offset": 500}, "remove": False}
        self.routes["save"](Saved(**payload))
        self.assertEqual(self.search()["saved"][0]["offset"], 0)
        payload["remove"] = True
        self.routes["save"](Saved(**payload))
        self.assertEqual(self.search()["saved"], [])
        payload["query"]["ocr"] = True
        with self.assertRaises(HTTPException) as private:
            self.routes["save"](Saved(**payload))
        self.assertEqual(private.exception.status_code, 422)
        with patch("backend.services.discovery.read_text", side_effect=["secret venue", None, "different"]):
            result = self.search(ocr=True, text="venue")
            self.assertEqual(result["ocrFailed"], 1)
            self.assertEqual(len(result["photos"]), 1)
            self.assertNotIn("secret", str(result))

    def test_existing_library_upgrade_and_reopen(self):
        with closing(schema.get_conn()) as conn, conn:
            conn.execute("DROP TABLE discovery_choice")
            conn.execute("DROP TABLE discovery_search")
            conn.execute("PRAGMA user_version=16")
            conn.execute("INSERT INTO image_favorite(image_id,favorited_at) VALUES (1,'2025')")
        schema.init_db(scan_sources=False)
        self.change("prefer")
        schema.init_db(scan_sources=False)
        self.assertEqual(self.search()["total"], 3)
        self.assertEqual(self.search()["preferred"], 1)
        self.assertEqual(self.search(include=["favorite"])["photos"][0]["id"], 1)
