"""Recheck automatic grouping on the idle assignment-review worker."""

from collections import Counter, defaultdict
from contextlib import closing
import sqlite3

import numpy as np

from ..db.errors import sqlite_is_busy
from ..db.schema import get_conn, sqlite_busy_timeout
from .capture_evidence import distinct_capture_indexes
from .clustering_profile import AUTOMATIC_PROFILE, calculate_profile, clustering_profile_is_manual
from .comparable_embeddings import active_embedding_space, comparable_embedding_condition
from .face_calibration import (
    _CAPTURE_FIELDS,
    _EMBEDDING_BYTES,
    _MIN_FOLD_PAIRS,
    _TRUSTED_FACES,
    _example,
    _split_examples,
)
from .library_epoch import get_library_epoch, library_epoch_guard
from .storage import _persist_clustering_profile, get_clustering_profile, library_settings_transaction

# Keep the quadratic comparison work bounded. Only a generation marker, never
# the underlying training examples, survives the worker's check.
_MAX_PEOPLE = 32
_MAX_PER_PERSON = 8
_MAX_ROWS = 2048
_checked = None


def _generation(conn):
    return conn.execute("SELECT generation FROM person_suggestion_state WHERE id = 1").fetchone()[0]


def _sample(conn, space):
    rows = conn.execute(
        f"""
        SELECT f.id AS face_id, c.person_id, c.id AS cluster_id, f.embedding,
               f.bbox_x, f.bbox_y, f.bbox_w, f.bbox_h, {_CAPTURE_FIELDS}
        {_TRUSTED_FACES} AND length(f.embedding) = ? AND {comparable_embedding_condition(space=space)}
        ORDER BY m.face_id DESC LIMIT ?
        """,
        (_EMBEDDING_BYTES, _MAX_ROWS),
    )
    people = defaultdict(list)
    by_id = {}
    for row in rows:
        example = _example(row)
        if example is not None:
            people[example.person_id].append(example)
            by_id[example.id] = row
    examples = []
    sampled_people = 0
    for group in people.values():
        indexes = list(distinct_capture_indexes([example.capture for example in group]))
        if len(indexes) >= 2:
            examples.extend(group[index] for index in indexes[:_MAX_PER_PERSON])
            sampled_people += 1
            if sampled_people == _MAX_PEOPLE:
                break
    training, holdout = _split_examples(examples)
    return [by_id[example.id] for example in training], holdout


def _enough_people(labels):
    counts = Counter(labels).values()
    positive = sum(n * (n - 1) // 2 for n in counts)
    negative = len(labels) * (len(labels) - 1) // 2 - positive
    return sum(n >= 2 for n in counts) >= 2 and min(positive, negative) >= _MIN_FOLD_PAIRS


def _improves(holdout, current, candidate):
    """Require a gain without extra missed matches or false merges on unseen people."""
    labels = np.asarray([sample.person_id for sample in holdout])
    vectors = np.vstack([sample.vector for sample in holdout])
    left, right = np.triu_indices(len(labels), 1)
    distances = 1.0 - (vectors @ vectors.T)[left, right]
    same = labels[left] == labels[right]
    improved = False
    for key in ("neighbor_threshold", "person_anchor_threshold"):
        if not 0 < candidate[key] < 1:
            return False
        before = distances <= current[key]
        after = distances <= candidate[key]
        for group in (same, ~same):
            delta = np.sum(after[group] != same[group]) - np.sum(before[group] != same[group])
            if delta > 0:
                return False
            improved |= delta < 0
    return improved


def refresh_automatic_profile(can_continue):
    """Apply at most one update per settled generation, without regrouping any faces."""
    global _checked
    if not can_continue():
        return False
    epoch = get_library_epoch()
    space = active_embedding_space()
    with closing(get_conn()) as conn:
        conn.execute("BEGIN")
        generation = _generation(conn)
        marker = (epoch, space, generation)
        if clustering_profile_is_manual(conn):
            _checked = None
            return False
        if _checked == marker:
            return False
        current = get_clustering_profile(conn)
        training, holdout = _sample(conn, space)

    if not _enough_people([row["person_id"] for row in training]) or not _enough_people([e.person_id for e in holdout]):
        _checked = marker
        return False
    if not can_continue():
        return False
    candidate = calculate_profile(training, ())["profile"]
    if not _improves(holdout, current, candidate):
        _checked = marker
        return False
    # Queue readiness can take locks. Check it before fencing the short write.
    if not can_continue() or active_embedding_space() != space:
        return False
    try:
        with sqlite_busy_timeout(100):
            return _publish(epoch, space, generation, candidate)
    except sqlite3.OperationalError as exc:
        if sqlite_is_busy(exc):
            return False  # Leave the generation due, yielding to foreground edits.
        raise


def _publish(epoch, space, generation, candidate):
    global _checked
    with library_epoch_guard() as library:
        if library != epoch:
            return False
        with library_settings_transaction() as conn:
            conn.execute("BEGIN IMMEDIATE")
            if _generation(conn) != generation or clustering_profile_is_manual(conn):
                return False
            _persist_clustering_profile(candidate, source=AUTOMATIC_PROFILE, conn=conn)
            # Changing thresholds can itself advance the suggestion generation.
            published = _generation(conn)
        _checked = (epoch, space, published)
    return True
