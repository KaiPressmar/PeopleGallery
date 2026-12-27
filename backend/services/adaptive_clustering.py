"""Recheck automatic grouping on the idle assignment-review worker."""

from collections import Counter, defaultdict
from contextlib import closing
from hashlib import sha256
import json
import sqlite3
from time import time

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
    _example,
    _split_examples,
)
from .library_epoch import get_library_epoch, library_epoch_guard
from .storage import (
    _persist_clustering_profile,
    _write_app_settings,
    get_clustering_profile,
    library_settings_transaction,
)

# Bound vector reads independently of library size. Allow headroom for duplicates
# before capping the quadratic comparisons at 32 people x 8 captures.
_MAX_PEOPLE = 32
_MAX_PER_PERSON = 8
_MAX_REJECTIONS = 1024
QUALITY_SETTING = "adaptive_quality_v1"
_checked = None


def _generation(conn):
    return conn.execute("SELECT generation FROM person_suggestion_state WHERE id = 1").fetchone()[0]


def _spread(items, limit):
    """Include both ends, even when imports or captures span many years."""
    if len(items) <= limit:
        return items
    return [items[i * (len(items) - 1) // (limit - 1)] for i in range(limit)]


def _sample(conn, space):
    # Rank identifiers only. Sorting full vectors here would copy potentially
    # gigabytes of data to SQLite temporary storage. A prolific person cannot
    # consume the budget for other people, regardless of import order.
    rows = conn.execute(
        f"""
        WITH eligible AS MATERIALIZED (
            SELECT f.id AS face_id, c.person_id,
                   CASE WHEN i.capture_time_source IS NULL OR i.capture_time_source NOT IN ('conflict','unavailable')
                        THEN COALESCE(i.captured_at_utc, i.captured_at) END AS taken
            FROM face_assignment_metadata m CROSS JOIN face f ON f.id = m.face_id
            JOIN cluster c ON c.id = f.cluster_id JOIN image i ON i.id = f.image_id
            WHERE m.trusted_person_id IS NOT NULL AND m.trusted_person_id = c.person_id
              AND f.review_status = 'active' AND length(f.embedding) = ? AND {comparable_embedding_condition(space=space)}
              AND NOT EXISTS (SELECT 1 FROM face_person_rejection r
                              WHERE r.face_id = f.id AND r.person_id = c.person_id)
        ), people AS (
            SELECT person_id, COUNT(*) AS photos, ROW_NUMBER() OVER (ORDER BY person_id)-1 AS pos,
                   COUNT(*) OVER () AS total
            FROM eligible GROUP BY person_id HAVING COUNT(*) >= 2
        ), ranked AS (
            SELECT e.face_id, p.photos,
                   ROW_NUMBER() OVER (PARTITION BY e.person_id ORDER BY e.taken, e.face_id)-1 AS frame
            FROM eligible e JOIN people p ON p.person_id = e.person_id
            WHERE total <= ?2 OR pos = 0 OR pos*(?2-1)/(total-1) > (pos-1)*(?2-1)/(total-1)
        )
        SELECT f.id AS face_id, c.person_id, c.id AS cluster_id, f.embedding,
               f.bbox_x, f.bbox_y, f.bbox_w, f.bbox_h, {_CAPTURE_FIELDS}
        FROM ranked r JOIN face f ON f.id = r.face_id JOIN cluster c ON c.id = f.cluster_id
        JOIN image i ON i.id = f.image_id
        WHERE photos <= ?3 OR frame = 0 OR frame*(?3-1)/(photos-1) > (frame-1)*(?3-1)/(photos-1)
        ORDER BY c.person_id, frame
        """,
        (_EMBEDDING_BYTES, 2 * _MAX_PEOPLE, 4 * _MAX_PER_PERSON),
    )
    people = defaultdict(list)
    by_id = {}
    for row in rows:
        example = _example(row)
        if example is not None:
            people[example.person_id].append(example)
            by_id[example.id] = row
    groups = []
    for group in people.values():
        indexes = list(distinct_capture_indexes([example.capture for example in group]))
        if len(indexes) >= 2:
            groups.append([group[index] for index in _spread(indexes, _MAX_PER_PERSON)])
    examples = [example for group in _spread(groups, _MAX_PEOPLE) for example in group]
    training, holdout = _split_examples(examples)
    return [by_id[example.id] for example in training], holdout


def _rejected_distances(conn, space, training, holdout):
    """A wider threshold must not admit a previously rejected match.

    A rejection is negative evidence even when its face has no known identity.
    Check it against confirmed examples from either fold, never using it as a
    positive example. Keep the validation pair counts independent of this veto.
    """
    references = defaultdict(list)
    for row in training:
        references[row["person_id"]].append(_example(row).vector)
    for example in holdout:
        references[example.person_id].append(example.vector)
    rows = conn.execute(
        f"""
        SELECT r.person_id, f.embedding
        FROM face_person_rejection r JOIN face f ON f.id = r.face_id
        WHERE r.person_id IN (SELECT value FROM json_each(?))
          AND f.review_status = 'active' AND length(f.embedding) = ?
          AND {comparable_embedding_condition(space=space)}
        LIMIT ?
        """,
        (json.dumps(list(references)), _EMBEDDING_BYTES, _MAX_REJECTIONS + 1),
    )
    distances = []
    for index, (person, blob) in enumerate(rows):
        if index == _MAX_REJECTIONS:
            return None  # Incomplete evidence permits tightening only.
        if not isinstance(blob, bytes):
            continue
        vector = np.frombuffer(blob, dtype=np.float32)
        norm = np.linalg.norm(vector)
        if np.isfinite(norm) and norm > 1e-12:
            distances.extend(1 - np.asarray(references[person]) @ (vector / norm))
    return np.asarray(distances)


def _enough_people(labels):
    counts = Counter(labels).values()
    positive = sum(n * (n - 1) // 2 for n in counts)
    negative = len(labels) * (len(labels) - 1) // 2 - positive
    return sum(n >= 2 for n in counts) >= 2 and min(positive, negative) >= _MIN_FOLD_PAIRS


def _improves(holdout, current, candidate, rejected, report):
    """Require a gain without extra missed matches or false merges on unseen people."""
    labels = np.asarray([sample.person_id for sample in holdout])
    vectors = np.vstack([sample.vector for sample in holdout])
    left, right = np.triu_indices(len(labels), 1)
    distances = 1.0 - (vectors @ vectors.T)[left, right]
    same = labels[left] == labels[right]
    errors = int(np.count_nonzero((distances <= current["person_anchor_threshold"]) != same))
    report.update(pairs=len(same), errors_before=errors, errors_after=errors)
    improved = False
    for key in ("neighbor_threshold", "person_anchor_threshold"):
        if not 0 < candidate[key] < 1:
            return False
        if candidate[key] > current[key] and (
            rejected is None or np.any((rejected > current[key]) & (rejected <= candidate[key]))
        ):
            return False
        before = distances <= current[key]
        after = distances <= candidate[key]
        for group in (same, ~same):
            delta = np.sum(after[group] != same[group]) - np.sum(before[group] != same[group])
            if delta > 0:
                return False
            improved |= delta < 0
    if improved:
        report["errors_after"] = int(np.count_nonzero((distances <= candidate["person_anchor_threshold"]) != same))
    return improved


def _previous_report(conn, space):
    row = conn.execute("SELECT value FROM app_settings WHERE key = ?", (QUALITY_SETTING,)).fetchone()
    try:
        report = json.loads(row[0]) if row else {}
    except (TypeError, ValueError):
        return {}
    return report if isinstance(report, dict) and report.get("_space") == space else {}


def _compare_holdout(report, previous, holdout):
    """Keep a local reference only for identical trusted faces and labels."""
    identities = sorted((example.id, example.person_id) for example in holdout)
    digest = sha256(json.dumps(identities).encode()).hexdigest()
    report["_holdout"] = digest
    if (
        previous.get("_space") == report["_space"]
        and previous.get("_holdout") == digest
        and previous.get("pairs") == report["pairs"]
    ):
        errors = previous.get("errors_after")
        if type(errors) is int and 0 <= errors <= report["pairs"]:
            reference = previous.get("_reference_errors")
            if type(reference) is int and 0 <= reference < errors:
                errors = reference
            report["_reference_errors"] = errors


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
        previous = _previous_report(conn, space)
        if previous.get("_generation") == generation:
            _checked = marker
            return False
        current = get_clustering_profile(conn)
        # Ranking trusted identifiers can scan a large archive. Yield if the
        # person starts editing again instead of holding a long read snapshot.
        interrupted = False

        def yield_to_edits():
            nonlocal interrupted
            interrupted = not can_continue()
            return int(interrupted)

        conn.set_progress_handler(yield_to_edits, 50_000)
        try:
            training, holdout = _sample(conn, space)
        except sqlite3.OperationalError:
            if interrupted:
                return False
            raise
        finally:
            conn.set_progress_handler(None, 0)
        first = [row["person_id"] for row in training]
        second = [e.person_id for e in holdout]
        enough = _enough_people(first) and _enough_people(second)
        if enough:
            rejected = _rejected_distances(conn, space, training, holdout)

    if not can_continue():
        return False
    report = {
        "_space": space,
        "checked_at": int(time()),
        "sampled_faces": len(first) + len(second),
        "sampled_people": len(set(first + second)),
        "outcome": "insufficient",
        "pairs": 0,
        "errors_before": None,
        "errors_after": None,
        "previous_errors": previous.get("errors_after" if previous.get("pairs") else "previous_errors"),
        "previous_pairs": previous.get("pairs" if previous.get("pairs") else "previous_pairs"),
    }
    candidate = None
    if enough:
        proposed = calculate_profile(training, ())["profile"]
        if _improves(holdout, current, proposed, rejected, report):
            report["outcome"] = "applied"
            candidate = proposed
        else:
            report["outcome"] = "kept"
        _compare_holdout(report, previous, holdout)
    # Queue readiness can take locks. Check it before fencing the short write.
    if not can_continue() or active_embedding_space() != space:
        return False
    try:
        with sqlite_busy_timeout(100):
            return _publish(epoch, space, generation, candidate, report)
    except sqlite3.OperationalError as exc:
        if sqlite_is_busy(exc):
            return False  # Leave the generation due, yielding to foreground edits.
        raise


def _publish(epoch, space, generation, candidate, report):
    global _checked
    with library_epoch_guard() as library:
        if library != epoch:
            return False
        with library_settings_transaction() as conn:
            conn.execute("BEGIN IMMEDIATE")
            if _generation(conn) != generation or clustering_profile_is_manual(conn):
                return False
            if candidate is not None:
                _persist_clustering_profile(candidate, source=AUTOMATIC_PROFILE, conn=conn)
            # Changing thresholds can itself advance the suggestion generation.
            published = _generation(conn)
            report["_generation"] = published
            _write_app_settings([(QUALITY_SETTING, json.dumps(report))], conn=conn)
        _checked = (epoch, space, published)
    return candidate is not None
