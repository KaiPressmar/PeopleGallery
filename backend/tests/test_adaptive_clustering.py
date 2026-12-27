"""Automatic grouping learns from confirmed examples, never its own predictions."""

from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import numpy as np

from backend.db import schema
from backend.services import adaptive_clustering as adaptive, storage
from backend.services.assignment_review_metadata import set_trusted_person
from backend.services.clustering_profile import clustering_profile_is_manual
from backend.services.comparable_embeddings import active_embedding_space
from backend.services.library_epoch import invalidate_library_epoch


class AdaptiveGroupingTest(unittest.TestCase):
    def setUp(self):
        cache = patch.object(adaptive, "_checked", None)
        cache.start()
        self.addCleanup(cache.stop)
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        database = patch.object(schema, "DB_PATH", str(Path(folder.name) / "library.sqlite"))
        database.start()
        self.addCleanup(database.stop)
        schema.init_db(scan_sources=False)
        self.conn = schema.get_conn()
        self.addCleanup(self.conn.close)
        storage._persist_clustering_profile(storage._derive_clustering_profile(0.20), source="auto")
        for person in range(1, 17):
            self.conn.execute("INSERT INTO person(id, name) VALUES (?, ?)", (person, f"Person {person}"))
            self.conn.execute("INSERT INTO cluster(id, person_id) VALUES (?, ?)", (person, person))
            for view in range(2):
                vector = np.zeros(512, dtype=np.float32)
                vector[person] = 0.61 if view else 1.0
                vector[person + 16] = np.sqrt(1 - 0.61**2) if view else 0
                vector[0] = 0.1
                label = f"{person}-{view}.jpg"
                image = self.conn.execute(
                    "INSERT INTO image(path, directory, filename) VALUES (?, '/', ?)", ("/" + label, label)
                ).lastrowid
                face = self.conn.execute(
                    """INSERT INTO face(image_id, cluster_id, embedding, embedding_space, bbox_x, bbox_y, bbox_w, bbox_h)
                       VALUES (?,?,?,?,0,0,40,40)""",
                    (image, person, vector.tobytes(), active_embedding_space()),
                ).lastrowid
                set_trusted_person(self.conn, [face], person, True)
        self.conn.commit()

    def test_idle_tuning_runs_once_and_preserves_people(self):
        self.conn.execute("INSERT INTO face_person_rejection VALUES (1, 2)")
        self.conn.execute("INSERT INTO face_pair_separation VALUES (1, 3)")
        self.conn.commit()
        tables = ["face", "cluster", "face_assignment_metadata", "face_person_rejection", "face_pair_separation"]

        def snapshot():
            return [self.conn.execute(f"SELECT * FROM {table}").fetchall() for table in tables]

        before = snapshot()
        self.assertTrue(adaptive.refresh_automatic_profile(lambda: True))
        self.assertEqual(snapshot(), before)
        self.assertFalse(clustering_profile_is_manual())
        self.assertGreater(storage.get_cluster_distance_threshold(), 0.2)
        with patch.object(adaptive, "_sample") as sample:
            self.assertFalse(adaptive.refresh_automatic_profile(lambda: True))
            sample.assert_not_called()

    def test_waits_for_confirmed_compatible_independent_examples_and_retries(self):
        set_trusted_person(self.conn, [1], 1, False)
        self.conn.commit()
        training = adaptive.calculate_profile
        with patch.object(adaptive, "calculate_profile", wraps=training) as calculate:
            self.assertFalse(adaptive.refresh_automatic_profile(lambda: True))
            self.conn.execute("UPDATE face SET embedding_space='foreign' WHERE id=2")
            set_trusted_person(self.conn, [1], 1, True)
            self.conn.commit()
            self.assertFalse(adaptive.refresh_automatic_profile(lambda: True))
            self.conn.execute("UPDATE face SET embedding_space=? WHERE id=2", (active_embedding_space(),))
            self.conn.execute("UPDATE image SET visual_hash='copy' WHERE id IN (1,2)")
            self.conn.commit()
            self.assertFalse(adaptive.refresh_automatic_profile(lambda: True))
            calculate.assert_not_called()
            self.conn.execute("UPDATE image SET visual_hash='different' WHERE id=2")
            self.conn.commit()
            self.assertTrue(adaptive.refresh_automatic_profile(lambda: True))
            calculate.assert_called_once()

    def test_rejects_candidate_with_more_false_matches(self):
        original = storage.get_clustering_profile()
        candidate = {**original, "neighbor_threshold": 0.999}
        with patch.object(adaptive, "calculate_profile", return_value={"profile": candidate}):
            self.assertFalse(adaptive.refresh_automatic_profile(lambda: True))
        self.assertEqual(original, storage.get_clustering_profile())

    def test_worker_yields_to_writer_and_retries_same_generation(self):
        self.conn.execute("BEGIN IMMEDIATE")
        self.assertFalse(adaptive.refresh_automatic_profile(lambda: True))
        self.conn.rollback()
        self.assertTrue(adaptive.refresh_automatic_profile(lambda: True))

    def test_upgrade_cannot_replace_manual_change_during_computation(self):
        from backend.services.clustering_profile import auto_tune_cluster_distance_threshold

        def racing_update(*args):
            storage.set_clustering_strictness(0.65)
            return adaptive.calculate_profile(*args)

        with patch("backend.services.clustering_profile.calculate_profile", side_effect=racing_update):
            with self.assertRaisesRegex(ValueError, "manually"):
                auto_tune_cluster_distance_threshold(keep_manual_profile=True)
        self.assertAlmostEqual(storage.get_clustering_profile()["strictness"], 0.65)

    def test_stale_epoch_generation_or_manual_override_stops_publication(self):
        calculate = adaptive.calculate_profile

        def unconfirm():
            set_trusted_person(self.conn, [1], 1, False)
            self.conn.commit()

        for edit in (invalidate_library_epoch, unconfirm, lambda: storage.set_clustering_strictness(0.65)):

            def racing_update(*args):
                edit()
                return calculate(*args)

            with patch.object(adaptive, "calculate_profile", side_effect=racing_update) as compute:
                self.assertFalse(adaptive.refresh_automatic_profile(lambda: True))
                compute.assert_called_once()
            if edit == unconfirm:
                set_trusted_person(self.conn, [1], 1, True)
                self.conn.commit()
        self.assertTrue(clustering_profile_is_manual())
        self.assertFalse(adaptive.refresh_automatic_profile(lambda: True))
        self.assertAlmostEqual(storage.get_clustering_profile()["strictness"], 0.65)
