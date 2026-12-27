"""Replayed counterexamples from the mixed-source trip review."""

import unittest
from datetime import datetime, timedelta, timezone

from backend.services.album_suggestions import _capture, _events, _trips
from backend.services.journey import build_journey


def capture(image_id, minutes, longitude=0, *, source="gps_utc", offset=0, visual=None):
    wall = datetime(2025, 1, 1, 13) + timedelta(minutes=minutes)
    return _capture(
        {
            "image_id": image_id,
            "visible": True,
            "latitude": 50 if longitude is not None else None,
            "longitude": longitude,
            "captured_at": wall.isoformat(),
            "captured_at_utc": (wall - timedelta(minutes=offset)).replace(tzinfo=timezone.utc).isoformat()
            if source != "local"
            else None,
            "capture_time_source": source,
            "visual_hash": visual,
        }
    )


class TripEvidenceTest(unittest.TestCase):
    def test_interruption_near_one_endpoint_preserves_only_the_reliable_core(self):
        before, after = capture(1, 0), capture(3, 90, 1)
        for interrupts in ([], [capture(2, 4, source="local")]):
            (trip,) = _trips([before, *interrupts, after])
            self.assertEqual(trip.members, (before, after))
        for interrupt in (capture(2, 4, 2, source="local"), capture(2, 40, source="local")):
            self.assertFalse(list(_trips([before, interrupt, after])))

    def test_impossible_jump_never_creates_a_leg_even_at_short_distances(self):
        for minutes, longitude in ((1, 1), (0.1, 0.1)):
            photos = [capture(1, 0), capture(2, minutes, longitude)]
            self.assertEqual(build_journey([p.observed for p in photos])["connections"], [])
            self.assertFalse(list(_trips(photos)))
        photos = [capture(1, 0), capture(2, 1, 1), capture(3, 2), capture(4, 90, 1)]
        (trip,) = _trips(photos)
        self.assertNotIn(photos[1], trip.members)

    def test_midnight_and_interleaved_unknown_camera_are_not_travel(self):
        for middle in ([], [capture(2, 659, None)]):
            self.assertFalse(list(_trips([capture(1, 655), *middle, capture(3, 665)])))

    def test_local_event_still_works_but_cannot_bridge_contradictory_utc(self):
        photos = [capture(i, i * 3, None, source="local") for i in range(4)]
        self.assertEqual(len(list(_events(photos))), 1)
        self.assertFalse(list(_trips(photos)))
        photos[0], photos[-1] = capture(1, 0), capture(4, 9, offset=-60)
        self.assertFalse(list(_events(photos)))

    def test_same_pixels_and_bursts_do_not_supply_independent_evidence(self):
        self.assertFalse(list(_trips([capture(1, 0, visual="x"), capture(2, 90, 1, visual="x")])))
        photos = [capture(1, 0), capture(2, 30, 0.3), capture(3, 30, 0.3), capture(4, 90, 0.3), capture(5, 120)]
        self.assertFalse(list(_trips(photos)))

    def test_isolated_outlier_is_preserved_as_an_uncertain_observation_only(self):
        photos = [capture(1, 0), capture(2, 45, 50), capture(3, 90, 1)]
        (trip,) = _trips(photos)
        self.assertEqual([p.id for p in trip.members], [1, 3])
        journey = build_journey([p.observed for p in photos])
        self.assertEqual(journey["uncertain_count"], 1)
        self.assertTrue(journey["stops"][1]["isolated"])
        self.assertEqual(journey["connections"], [])

    def test_interleaved_incompatible_streams_do_not_vote_each_other_away(self):
        photos = [capture(i + 1, 30 * i, longitude) for i, longitude in enumerate((0, 50, 1, 51))]
        self.assertFalse(list(_trips(photos)))
        journey = build_journey([p.observed for p in photos])
        self.assertEqual(journey["connections"], [])
        self.assertFalse(any(stop.get("isolated") for stop in journey["stops"]))

    def test_clock_holds_out_the_last_instant_and_requires_independent_moments(self):
        from backend.services.trip_evidence import checked_offset

        start = datetime(2026, 3, 29, 1)
        pairs = [
            (start + timedelta(hours=i, minutes=345), (start + timedelta(hours=i)).replace(tzinfo=timezone.utc))
            for i in range(3)
        ]
        self.assertEqual(checked_offset(pairs), -345 * 60)
        self.assertIsNone(checked_offset([pairs[0], pairs[0], pairs[2]]))
        self.assertIsNone(checked_offset([*pairs[:2], (pairs[2][0] + timedelta(hours=1), pairs[2][1])]))

    def test_gap_boundary_uses_elapsed_time_not_calendar_dates(self):
        for hours, expected in ((47.99, 1), (48, 1), (48.01, 0)):
            with self.subTest(hours=hours):
                photos = [capture(1, 0), capture(2, 60 * hours, 0.25)]
                self.assertEqual(len(list(_trips(photos))), expected)
