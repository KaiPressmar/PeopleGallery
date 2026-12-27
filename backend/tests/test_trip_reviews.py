"""Integration checks for explicit, reversible decisions in the desktop library."""

import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.api.album_suggestions import create_album_suggestions_router
from backend.api.albums import router
from backend.db import schema


class ReviewTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        database = patch.object(schema, "DB_PATH", str(Path(folder.name) / "library.sqlite"))
        database.start()
        self.addCleanup(database.stop)
        schema.init_db(scan_sources=False)
        with closing(schema.get_conn()) as conn, conn:
            for i, lon in enumerate((0, 1), 1):
                wall = f"2025-01-01T1{i}:00:00"
                conn.execute(
                    """INSERT INTO image(id,path,directory,filename,latitude,longitude,captured_at,
                         captured_at_utc,capture_time_source) VALUES (?, ?, '.', ?, 50, ?, ?, ?, 'exif_original_offset')""",
                    (i, str(i), str(i), lon, wall, wall + "+00:00"),
                )
        app = FastAPI()
        app.include_router(create_album_suggestions_router())
        app.include_router(router)
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.base = "/api/album-suggestions"
        self.key = self.client.get(self.base).json()["suggestions"][0]["id"]
        self.detail = f"{self.base}/{self.key}?year=2025"
        self.route = f"{self.base}/{self.key}/review?year=2025"
        self.epoch = self.client.get(self.detail).json()["expected_library_id"]
        self.data = dict(
            evidence_id=self.client.get(self.detail).json()["evidence_id"],
            expected_library_id=self.epoch,
            included=[1],
            excluded=[2],
            rejected=True,
            revision=0,
        )

    def test_reject_reopen_and_undo_with_stale_writers(self):
        saved = self.client.put(self.route, json=self.data)
        self.assertEqual(saved.status_code, 200)
        schema.init_db(scan_sources=False)
        self.assertTrue(self.client.get(self.base).json()["suggestions"][0]["rejected"])
        self.assertEqual(self.client.get(self.detail).json()["review"], saved.json())
        self.assertEqual(self.client.put(self.route, json=self.data).status_code, 409)
        album = dict(
            expected_library_id=self.epoch,
            image_ids=[1],
            name="Visit",
            kind="trip",
            suggestion_id=self.key,
            review_revision=0,
        )
        self.assertEqual(self.client.post("/api/albums", json=album).status_code, 409)
        undo = self.client.put(self.route, json=dict(self.data, included=[], excluded=[], rejected=False, revision=1))
        self.assertEqual(undo.json(), dict(included=[], excluded=[], rejected=False, revision=2))
        self.assertEqual(self.client.post("/api/albums", json=album).status_code, 409)
        self.assertEqual(self.client.post("/api/albums", json=dict(album, review_revision=2)).status_code, 201)
        with closing(schema.get_conn()) as conn:
            self.assertEqual(
                tuple(conn.execute("SELECT longitude,captured_at FROM image WHERE id=2").fetchone()),
                (1, "2025-01-01T12:00:00"),
            )

    def test_unknown_invalid_and_replaced_selections(self):
        for changes, code in [
            ({"evidence_id": "0" * 64}, 409),
            ({"included": [999]}, 409),
            ({"included": [2]}, 422),
            ({"expected_library_id": "changed"}, 409),
        ]:
            self.assertEqual(self.client.put(self.route, json=self.data | changes).status_code, code)
        self.assertEqual(self.client.get(self.detail).json()["review"]["revision"], 0)
        find = dict(image_ids=[1], expected_library_id=self.epoch)
        self.assertEqual(self.client.post(self.base + "/find", json=find).json()["suggestions"][0]["id"], self.key)
        self.assertEqual(self.client.post(self.base + "/find", json=dict(find, image_ids=[1] * 49)).status_code, 422)
        self.assertEqual(
            self.client.post(self.base + "/find", json=dict(find, expected_library_id="old")).status_code, 409
        )
