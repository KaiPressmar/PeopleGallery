"""Bounded local retrieval and camera-clock checks for opt-in trip review."""

from __future__ import annotations

import json
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from itertools import pairwise
from statistics import median

from .capture_evidence import camera_counter, capture_evidence, distinct_capture_indexes
from .catalog_visibility import visible_photo_sql
from .journey import _read_capture_time

MAX_REVIEW = 48
_MAX_PAIRS = 192
_MAX_SEQUENCE_ROWS = 2048
_FIELDS = """i.id AS image_id, i.latitude, i.longitude, i.captured_at, i.captured_at_utc,
             i.capture_time_source, i.content_hash, i.visual_hash, i.directory, i.filename, 1 AS visible"""


def visible_rows(conn, ids):
    if not ids:
        return {}
    rows = conn.execute(
        f"""SELECT {_FIELDS} FROM json_each(?) selected
            JOIN image i ON i.id = selected.value WHERE {visible_photo_sql("i.id")}""",
        (json.dumps(sorted(ids)),),
    )
    return {row["image_id"]: dict(row) for row in rows}


def sample(items, limit):
    """Cover both ends and intermediate moments, regardless of library size."""
    if len(items) <= limit:
        return items
    return [items[index * (len(items) - 1) // (limit - 1)] for index in range(limit)]


def pixel_matches(conn, rows):
    # Byte-identical files already share an image ID in the catalogue. The
    # partial visual-hash index also finds pixel-identical metadata rewrites.
    hashes = list(dict.fromkeys(row["visual_hash"] for row in rows if row.get("visual_hash")))
    if not hashes:
        return {}
    found = conn.execute(
        f"""SELECT {_FIELDS} FROM image i
            WHERE i.visual_hash IN (SELECT value FROM json_each(?))
              AND i.id NOT IN (SELECT value FROM json_each(?)) AND {visible_photo_sql("i.id")}
            ORDER BY i.visual_hash, i.id LIMIT ?""",
        (json.dumps(sample(hashes, 512)), json.dumps([row["image_id"] for row in rows]), _MAX_PAIRS),
    )
    return {row["image_id"]: dict(row) for row in found}


def neighbors(references, similar):
    """Global model hits are review material, never measured time or place."""
    hits = {}
    status = "unavailable"
    if similar:
        for image_id in sample(references, 4):
            matches = similar(image_id, None)
            if matches is None:
                continue
            # A bounded top-k search cannot establish absence in the full index.
            status = "limited"
            for candidate, kind in matches.items():
                if kind == "variant" or candidate not in hits:
                    hits[candidate] = kind
    return hits, status


def checked_offset(pairs: list[tuple[datetime, datetime]]) -> int | None:
    """Check a constant UTC-minus-wall shift against a held-out final moment."""
    if len(pairs) < 3 or pairs[-1][0] - pairs[0][0] < timedelta(minutes=30):
        return None
    if any(
        wall2 - wall1 < timedelta(minutes=1) or utc2 - utc1 < timedelta(minutes=1)
        for (wall1, utc1), (wall2, utc2) in pairwise(pairs)
    ):
        return None
    offsets = [(utc.astimezone(timezone.utc).replace(tzinfo=None) - wall).total_seconds() for wall, utc in pairs]
    estimate = median(offsets[:-1])
    if any(abs(offset - estimate) > 60 for offset in offsets):
        return None
    return round(estimate)


def _clock_segments(pairs):
    """Split at clock resets or large counter/time gaps. Never extrapolate."""
    segment = []
    for frame, wall, utc in sorted(pairs):
        if segment:
            previous_frame, previous_wall, previous_utc = segment[-1]
            elapsed = utc - previous_utc
            if (
                frame - previous_frame > 500
                or elapsed > timedelta(hours=12)
                or elapsed < timedelta()
                or abs((wall - previous_wall) - elapsed) > timedelta(seconds=60)
            ):
                yield segment
                segment = []
        segment.append((frame, wall, utc))
    yield segment


def clock_candidates(conn, anchors, copies):
    """Interpolate only inside a checked run, ignoring file and import dates."""
    sources = defaultdict(list)
    by_hash = defaultdict(list)
    for anchor in anchors:
        key = anchor.row.get("visual_hash")
        if key and anchor.utc:
            by_hash[key].append(anchor.utc)
    # A phone or camera can supply its own simultaneous pair via EXIF
    # DateTimeOriginal + GPS UTC. GPS-only imports synthesize an equal display
    # time; exclude that ambiguous case. Repeated pixels must not vote twice.
    evidence = [capture_evidence(p.row) for p in anchors]
    for index in distinct_capture_indexes(evidence):
        anchor = anchors[index]
        if anchor.row["capture_time_source"] != "gps_utc" or anchor.wall == anchor.utc.replace(tzinfo=None):
            continue
        counter = camera_counter(anchor.row)
        if counter:
            source, frame = counter
            sources[source].append((frame, anchor.wall, anchor.utc))
    for row in copies.values():
        reference = by_hash[row["visual_hash"]]
        wall = _read_capture_time(row["captured_at"])
        counter = camera_counter(row)
        if (
            not counter
            or len(reference) != 1
            or not wall
            or row["capture_time_source"] not in {"local", "exif_original_offset"}
        ):
            continue
        source, frame = counter
        sources[source].append((frame, wall.replace(tzinfo=None), reference[0]))
    result = {}
    for source, pairs in sorted(sources.items(), key=lambda entry: -len(entry[1]))[:4]:
        if len(pairs) < 3:
            continue
        rows = conn.execute(
            f"""SELECT {_FIELDS} FROM image i WHERE i.directory = ?
                AND {visible_photo_sql("i.id")} LIMIT ?""",
            (source[0], _MAX_SEQUENCE_ROWS + 1),
        ).fetchall()
        if len(rows) > _MAX_SEQUENCE_ROWS:
            # Unknown competing counters could indicate a second camera.
            continue
        frames = sorted(
            ((key[1], dict(row)) for row in rows if (key := camera_counter(row)) and key[0] == source),
            key=lambda item: item[0],
        )
        counts = Counter(number for number, _ in frames)
        for segment in _clock_segments(pairs):
            offset = checked_offset([(wall, utc) for _, wall, utc in segment])
            if offset is None:
                continue
            low, first, _ = segment[0]
            high, last, _ = segment[-1]
            if any(counts[n] > 1 for n in counts if low <= n <= high):
                continue
            previous = first
            candidates = {}
            for number, row in frames:
                if not low < number < high:
                    continue
                wall = _read_capture_time(row["captured_at"])
                if not wall or row["capture_time_source"] not in {"local", "exif_original_offset"}:
                    continue
                wall = wall.replace(tzinfo=None)
                if not previous <= wall <= last:
                    candidates.clear()
                    break
                previous = wall
                if row["image_id"] in copies or row["latitude"] is not None or row["longitude"] is not None:
                    continue
                candidates[row["image_id"]] = offset
            result.update(candidates)
    return result


def same_sequence(before, item, after):
    """Two measured anchors bound a plausible counter run. Never cross a reset."""
    first, middle, last = map(camera_counter, (before, item, after))
    return bool(
        first
        and middle
        and last
        and first[0] == middle[0] == last[0]
        and first[1] < middle[1] < last[1] <= first[1] + 500
    )
