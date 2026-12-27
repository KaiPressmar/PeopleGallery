"""Conservative, pass-local adjustments learned from explicit review evidence."""

from collections import defaultdict
from itertools import islice

import numpy as np

from ..db.schema import FACE_REVIEW_STATUS_ACTIVE
from .assignment_review_metadata import assignment_metadata_available
from .capture_evidence import distinct_capture_indexes
from .clustering_profile import clustering_profile_is_manual
from .comparable_embeddings import comparable_embedding_condition
from .storage import _valid_face_vectors

_MAX_NEGATIVES = 2048
_MAX_PERSON_NEGATIVES = 32


def rejection_examples(conn, person_id=None):
    """Use only active, comparable, explicit rejections. Never infer a label from a dismissal."""
    if not assignment_metadata_available(conn) or clustering_profile_is_manual(conn):
        return {}
    # Select ids before loading vector blobs. Balance across people and apply
    # the optional interactive filter only after fixing the same bounded sample.
    rows = conn.execute(
        f"""WITH ranked AS (
                SELECT r.face_id, r.person_id,
                       row_number() OVER (PARTITION BY r.person_id ORDER BY r.face_id DESC) AS position
                FROM face_person_rejection r JOIN face f ON f.id = r.face_id
                WHERE f.review_status = ? AND length(f.embedding) = 2048 AND {comparable_embedding_condition()}
            ), sample AS (
                SELECT face_id, person_id FROM ranked WHERE position <= ?
                ORDER BY position, face_id DESC, person_id LIMIT ?
            )
            SELECT s.person_id, f.embedding FROM sample s JOIN face f ON f.id = s.face_id
            WHERE ? IS NULL OR s.person_id = ?""",
        (FACE_REVIEW_STATUS_ACTIVE, _MAX_PERSON_NEGATIVES, _MAX_NEGATIVES, person_id, person_id),
    )
    by_person = defaultdict(list)
    for row in rows:
        by_person[row["person_id"]].append(row)
    result = {}
    for person, group in by_person.items():
        _, vectors = _valid_face_vectors(group)
        if len(vectors):
            result[person] = vectors
    return result


def closer_rejection(negatives, vector, distance):
    """Only veto a close resemblance that beats the positive match by a clear margin."""
    return negatives is not None and distance > 0.04 and np.max(negatives @ vector) > max(0.90, 1 - distance + 0.04)


def temporal_centers(centers, vectors, captures):
    """Keep distinct looks backed by repeated, independent confirmations in different eras."""
    periods = defaultdict(list)
    for index in range(len(captures)):
        instant = captures[index].instant
        if instant is not None:
            periods[instant.year // 5].append(index)
    supported = [indexes for _, indexes in sorted(periods.items()) if len(indexes) >= 2]
    if len(supported) < 2:
        return centers
    # Cover the full date range even for a long history. Each added prototype must
    # be an actual named face, as required by the stale review competitor check.
    for slot in np.linspace(0, len(supported) - 1, min(4, len(supported)), dtype=int):
        era = vectors[supported[slot]]
        center = era[np.argmax(era @ era.mean(axis=0))]
        if np.count_nonzero(era @ center >= 0.80) >= 2 and np.max(centers @ center) < 0.92:
            centers = np.vstack([centers, center])
    return centers


def _place(row):
    lat, lon = row["latitude"], row["longitude"]
    if isinstance(lat, (int, float)) and isinstance(lon, (int, float)) and -90 <= lat <= 90 and -180 <= lon <= 180:
        return round(lat, 2), round(lon, 2)
    return None


class ReviewProfiles:
    """Summarize independent confirmed appearances and weak context for one scoring pass."""

    def __init__(self):
        self.limits = {}
        self.people = defaultdict(set)
        self.images = defaultdict(set)
        self.places = defaultdict(set)
        self.years = defaultdict(set)

    def observe(self, person, rows, vectors, captures, independent):
        # A person's broadest well-supported appearance controls the ceiling.
        # Small or unconfirmed groups do not influence the threshold.
        if len(independent) >= 4:
            sample = vectors[independent[:32]]
            distances = 1 - sample @ sample.T
            np.fill_diagonal(distances, np.inf)
            # Tighten only beyond a generous buffer around the observed spread.
            limit = max(0.22, float(np.max(distances.min(axis=1))) + 0.16)
            self.limits[person] = max(limit, self.limits.get(person, 0.0))
        for index in independent:
            row = rows[index]
            self.people[row["image_id"]].add(person)
            self.images[person].add(row["image_id"])
            if (place := _place(row)) is not None:
                self.places[person].add(place)
            if (instant := captures[index].instant) is not None:
                self.years[person].add(instant.year)

    def prioritize(self, score, person, rows, captures, distance):
        """Break close ties after evidence checks, never cross the recommendation boundary."""
        if not self.images.get(person):
            return score
        # A different appearance is more informative than another near-copy.
        informative = distance >= 0.10
        nearby = familiar = contemporary = False
        for index in islice(distinct_capture_indexes(captures), 8):
            row = rows[index]
            nearby |= _place(row) in self.places[person]
            instant = captures[index].instant
            if instant is not None:
                contemporary |= any(instant.year + gap in self.years[person] for gap in (-1, 0, 1))
            for companion in self.people.get(row["image_id"], ()):
                if companion != person and not self.images[person].isdisjoint(self.images[companion]):
                    familiar = True
                    break
        bonus = 0.01 * informative + 0.005 * (nearby + familiar + contemporary)
        return min(1.0 if score >= 0.72 else float(np.nextafter(0.72, 0.0)), score + bonus)
