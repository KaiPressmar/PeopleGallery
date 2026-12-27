"""Recognition summaries and one-time invalidation of pending proposals."""

from contextlib import closing
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from backend.db import migrations, schema
from backend.services.comparable_embeddings import active_embedding_space
from backend.services.recognition_quality import recognition_quality


class RecognitionQualityTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        database = patch.object(schema, "DB_PATH", str(Path(folder.name) / "library.sqlite"))
        database.start()
        self.addCleanup(database.stop)
        with (
            patch.object(migrations, "MIGRATIONS", tuple(m for m in migrations.MIGRATIONS if m.version <= 15)),
            patch.object(schema, "SCHEMA_VERSION", 15),
        ):
            schema.init_db(scan_sources=False)
        with closing(schema.get_conn()) as conn, conn:
            conn.execute("INSERT INTO person(id,name) VALUES (1,'Example')")
            conn.execute("INSERT INTO cluster(id,person_id) VALUES (1,1)")
            for i in [1, 2]:
                path = f"/{i}.jpg"
                conn.execute("INSERT INTO image(id,path,directory,filename) VALUES(?,?,'/',?)", (i, path, path))
                conn.execute(
                    """INSERT INTO face(id,image_id,cluster_id,embedding,embedding_space,bbox_x,bbox_y,bbox_w,bbox_h)
                    VALUES(?,?,1,?,?,0,0,50,50)""",
                    (i, i, b"a" * 2048, active_embedding_space()),
                )
            conn.execute("INSERT INTO face_assignment_metadata(face_id,trusted_person_id) VALUES(1,1)")
            conn.execute("UPDATE person_suggestion_state SET processed_generation=generation")
        schema.init_db(scan_sources=False)
        self.conn = schema.get_conn()
        self.addCleanup(self.conn.close)

    def test_quality_includes_only_eligible_single_photo_people(self):
        self.assertEqual(recognition_quality(), {"people": [{"id": 1, "name": "Example"}], "assessment": None})
        self.conn.execute("INSERT INTO face_assignment_metadata(face_id,trusted_person_id) VALUES(2,1)")
        self.conn.commit()
        self.assertEqual(recognition_quality()["people"], [])
        self.conn.execute("UPDATE face SET embedding_space='foreign' WHERE id=2")
        self.conn.commit()
        self.assertEqual(len(recognition_quality()["people"]), 1)
        self.conn.execute("INSERT INTO face_person_rejection VALUES(1,1)")
        self.conn.commit()
        self.assertEqual(recognition_quality()["people"], [])

    def test_ignores_stale_or_invalid_measurement_and_filters_private_fields(self):
        report = dict(
            _space=active_embedding_space(),
            _generation=3,
            checked_at=12345,
            sampled_faces=24,
            sampled_people=6,
            pairs=66,
            errors_before=5,
            errors_after=2,
            outcome="applied",
        )

        def result(value):
            self.conn.execute(
                "INSERT OR REPLACE INTO app_settings VALUES('adaptive_quality_v1',?)", (json.dumps(value),)
            )
            self.conn.commit()
            return recognition_quality()["assessment"]

        self.assertIsNone(result(dict(report, _space="foreign")))
        self.assertIsNone(result(dict(report, errors_after=-3)))
        self.assertIsNone(result([]))
        self.assertEqual(result(report), {k: v for k, v in report.items() if not k.startswith("_")})

    def test_upgrade_refreshes_once_and_tracks_mode_and_location(self):
        def generation():
            return self.conn.execute("SELECT generation,processed_generation FROM person_suggestion_state").fetchone()

        current, previous = generation()
        self.assertEqual(current, previous + 1)
        schema.init_db(scan_sources=False)
        self.assertEqual(generation()[0], current)
        self.conn.execute("UPDATE image SET latitude=10 WHERE id=1")
        self.conn.execute("UPDATE image SET latitude=10 WHERE id=1")
        self.conn.execute("INSERT OR REPLACE INTO app_settings VALUES ('cluster_profile_source','manual')")
        self.conn.execute("UPDATE app_settings SET value='auto' WHERE key='cluster_profile_source'")
        self.conn.execute("INSERT INTO app_settings VALUES('adaptive_quality_v1','{}')")
        self.assertEqual(generation()[0], current + 3)
        self.conn.execute("INSERT INTO face_pair_separation VALUES(1,2)")
        self.conn.execute("DELETE FROM face_pair_separation")
        self.assertEqual(generation()[0], current + 5)
