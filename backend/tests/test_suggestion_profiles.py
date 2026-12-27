"""Automatic suggestions may use review evidence but never rewrite it."""

from contextlib import closing
from math import cos, sin
import unittest
from unittest.mock import patch

import numpy as np

from backend.db import schema
from backend.services import person_face_scoring as scoring, person_suggestions, storage
from backend.services import suggestion_profiles
from backend.services.clustering_profile import CLUSTERING_PROFILE_SOURCE_SETTING
from backend.tests import test_person_suggestions as fixtures


def point(angle):
    return cos(angle), sin(angle)


class SuggestionProfileTest(unittest.TestCase):
    def setUp(self):
        self.photos = fixtures.PersonSuggestionTest()
        self.photos.setUp()
        self.addCleanup(self.photos.doCleanups)
        self.person, self.known = self.photos._group("Ada")
        _, self.open = self.photos._group()
        scoring.reset_person_face_scores()
        self.addCleanup(scoring.reset_person_face_scores)

    def mode(self, source):
        with closing(schema.get_conn()) as conn, conn:
            conn.execute(
                "INSERT OR REPLACE INTO app_settings(key,value) VALUES (?,?)",
                (CLUSTERING_PROFILE_SOURCE_SETTING, source),
            )

    def test_confirmed_eras_recover_distinct_look_and_manual_mode_freezes_learning(self):
        references = self.photos._faces(self.known, [point(0)] * 5 + [point(0.7)] * 2)
        for i, face in enumerate(references):
            self.photos._image_metadata(face, captured_at=f"{2020 if i < 5 else 2000}-01-0{i + 1}")
        targets = self.photos._faces(self.open, [point(1.0)] * 3)
        self.assertEqual(self.photos._refresh(), [])
        storage.set_trusted_assignment_examples(references, self.person)
        before = self.photos._membership()
        [match] = self.photos._refresh()
        self.assertEqual(match["face_ids"], targets)
        self.assertEqual(set(match["reference_face_ids"]), set(references[-2:]))
        self.mode("manual")
        self.assertEqual(self.photos._refresh(), [])
        self.mode("auto")
        self.assertEqual(self.photos._refresh()[0]["face_ids"], targets)
        self.assertEqual(self.photos._membership(), before)

    def test_tight_profile_needs_independent_confirmations(self):
        references = self.photos._faces(self.known, [point(0)] * 4)
        storage.set_trusted_assignment_examples(references, self.person)
        self.photos._faces(self.open, [point(0.77)] * 3)
        self.assertEqual(self.photos._refresh(), [])
        self.photos._image_metadata(references[0], visual_hash="copy")
        self.photos._image_metadata(references[1], visual_hash="copy")
        self.assertEqual(len(self.photos._refresh()), 1)

    def test_rejected_neighbour_vetoes_group_and_incremental_vote_until_withdrawn(self):
        self.photos._faces(self.known, [point(0)] * 12)
        _, other = self.photos._group("Ben")
        self.photos._faces(other, [point(2)] * 12)
        rejected, *neighbours = self.photos._faces(self.open, [point(0.55)] * 4)
        [original] = self.photos._refresh()
        self.assertTrue(scoring.refresh_person_face_scores())
        [batch] = scoring.get_person_batch_suggestions()["items"]
        storage.reject_face_person_assignments([rejected], self.person)
        with self.assertRaises(person_suggestions.StalePersonSuggestionError):
            person_suggestions.accept_person_suggestion_assignments([self.photos._decision(original, neighbours)])
        with self.assertRaises(scoring.StalePersonBatchError):
            scoring.accept_person_batch(self.person, batch["token"], neighbours)
        self.assertEqual(self.photos._refresh(), [])
        self.assertTrue(scoring.refresh_person_face_scores())
        self.assertEqual(scoring.get_person_batch_suggestions()["items"], [])
        self.mode("manual")
        [manual] = self.photos._refresh()
        self.assertEqual(manual["face_ids"], neighbours)
        self.mode("auto")
        with closing(schema.get_conn()) as conn, conn:
            conn.execute("DELETE FROM face_person_rejection")
        self.assertEqual(self.photos._refresh()[0]["face_ids"], [rejected, *neighbours])
        self.assertTrue(scoring.refresh_person_face_scores())
        self.assertEqual(scoring.get_person_batch_suggestions()["items"][0]["face_count"], 4)

    def test_context_prioritizes_existing_evidence_only(self):
        references = self.photos._faces(self.known, [point(0)] * 2)
        storage.set_trusted_assignment_examples(references, self.person)
        first = self.photos._faces(self.open, [point(0.68)] * 3)
        _, second = self.photos._group()
        next_faces = self.photos._faces(second, [point(0.68)] * 3)
        _, stranger = self.photos._group()
        far = self.photos._faces(stranger, [point(1.4)] * 3)
        before = self.photos._refresh()
        self.assertEqual([item["face_ids"] for item in before], [first, next_faces])
        for face in [references[0], next_faces[0], far[0]]:
            self.photos._image_metadata(face, latitude=51.2, longitude=11.2)
        after = self.photos._refresh()
        self.assertEqual([item["face_ids"] for item in after], [next_faces, first])
        self.assertEqual(after[0]["recommended"], before[0]["recommended"])
        self.assertEqual(after[0]["best_distance"], before[0]["best_distance"])

    def test_scoring_and_acceptance_share_the_same_bounded_compatible_rejections(self):
        other, _ = self.photos._group("Ben")
        first, second, foreign = self.photos._faces(self.open, [point(0), point(1), point(2)])
        storage.reject_face_person_assignments([first, foreign], self.person)
        storage.reject_face_person_assignments([second], other)
        with closing(schema.get_conn()) as conn, conn:
            conn.execute("UPDATE face SET embedding_space='foreign' WHERE id=?", (foreign,))
            with patch.object(suggestion_profiles, "_MAX_NEGATIVES", 1):
                self.assertEqual(list(suggestion_profiles.rejection_examples(conn)), [other])
                self.assertEqual(suggestion_profiles.rejection_examples(conn, self.person), {})
            with patch.object(suggestion_profiles, "_MAX_PERSON_NEGATIVES", 1):
                all_people = suggestion_profiles.rejection_examples(conn)
                one = suggestion_profiles.rejection_examples(conn, self.person)
                np.testing.assert_array_equal(all_people[self.person], one[self.person])
                self.assertAlmostEqual(one[self.person][0, 0], 1)

    def test_separation_blocks_group_even_if_recorded_after_publication(self):
        ref = self.photos._faces(self.known, [point(0)])[0]
        targets = self.photos._faces(self.open, [point(0)] * 4)
        [original] = self.photos._refresh()
        with closing(schema.get_conn()) as conn, conn:
            conn.execute("INSERT INTO face_pair_separation VALUES (?, ?)", (ref, targets[0]))
        with self.assertRaises(person_suggestions.StalePersonSuggestionError):
            person_suggestions.accept_person_suggestion_assignments([self.photos._decision(original)])
        self.mode("manual")
        self.assertEqual(self.photos._refresh()[0]["face_ids"], targets[1:])
