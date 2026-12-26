"""Find reviewable photo groups using locally registered capture evidence."""

from __future__ import annotations

import json
from bisect import bisect_left, bisect_right
from collections import Counter, defaultdict
from collections.abc import Callable
from contextlib import closing
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from itertools import islice
from uuid import NAMESPACE_URL, uuid5

from ..db.schema import get_conn
from . import trip_evidence as evidence_search
from .capture_evidence import camera_counter, capture_evidence, distinct_capture_indexes, same_capture
from .catalog_visibility import visible_photo_sql
from .geo_query import GeoPhotoSelection, photo_selection_sql
from .journey import (
    Observation,
    _UnlocatedCapture,
    _capture_clock,
    _distance_km,
    _infer_stop_membership,
    _read_capture_time,
    build_journey,
    plausible_leg,
)

MAX_YEAR = 9998
MAX_CAPTURE_ROWS = 75_000
MAX_SUGGESTIONS = 500
_MAX_UTC_ONLY_GUARDS = 2_000
_MAX_OPTIONAL = evidence_search.MAX_REVIEW
_CONTEXT = timedelta(days=22)
_EVENT_GAP = timedelta(minutes=45)
_EVENT_SPAN = timedelta(hours=5)
_TRIP_SPAN = timedelta(days=21)
OptionalSimilarity = Callable[[int, set[int] | None], set[int] | dict[int, str] | None]


@dataclass(frozen=True)
class Capture:
    row: dict
    wall: datetime
    utc: datetime | None
    observed: Observation | None
    visible: bool
    eligible: bool

    @property
    def id(self) -> int:
        return self.row["image_id"]

    @property
    def no_gps(self) -> bool:
        return self.row["latitude"] is None and self.row["longitude"] is None


@dataclass(frozen=True)
class Suggestion:
    kind: str
    members: tuple[Capture, ...]
    inferred_ids: tuple[int, ...] = ()
    possible_vacation: bool = False

    @property
    def id(self) -> str:
        # Prefer observed anchors for trips. A later import normally receives
        # a higher ID, so adding an earlier capture preserves linked albums.
        anchor = min(capture.id for capture in self.members if self.kind == "event" or capture.observed)
        return uuid5(NAMESPACE_URL, f"face-manager:album-suggestion:{self.kind}:{anchor}").hex

    @property
    def dates(self) -> tuple[date, date]:
        return min(photo.wall.date() for photo in self.members), max(photo.wall.date() for photo in self.members)

    def summary(self) -> dict:
        start, end = self.dates
        label = "Reise" if self.kind == "trip" else "Ereignis"
        title = f"{label} am {start.day:02d}.{start.month:02d}.{start.year}"
        if start != end:
            title = f"{label} vom {start.day:02d}.{start.month:02d}.{start.year} bis {end.day:02d}.{end.month:02d}.{end.year}"
        return {
            "id": self.id,
            "kind": self.kind,
            "possible_vacation": self.possible_vacation,
            "start_time": min(photo.wall for photo in self.members).strftime("%H:%M"),
            "title": title,
            "from_date": start.isoformat(),
            "to_date": end.isoformat(),
            "photo_count": len(self.members),
            "cover_image_id": next((photo.id for photo in self.members if photo.observed), self.members[0].id),
            "location_hints": _location_hints(self.members),
            "reason": (
                "Zeitlich zusammenhängende Aufnahmen mit passenden Standorten"
                if self.kind == "trip"
                else "Mehrere Aufnahmen in kurzer Folge"
            ),
        }


def _location_hints(members: tuple[Capture, ...]) -> list[dict[str, float]]:
    observed = [photo.observed for photo in members if photo.observed and photo.visible]
    if not observed:
        return []

    def cell(observation):
        return round(observation.latitude, 2), round(observation.longitude, 2)

    first, last = observed[0], observed[-1]
    first_key, last_key = cell(first), cell(last)
    intermediate = {}
    for location in observed[1:-1]:
        key = cell(location)
        if key not in (first_key, last_key):
            intermediate.setdefault(key, location)
    representatives = list(intermediate.values())
    if len(representatives) > 3:
        representatives = [representatives[len(representatives) * step // 4] for step in (1, 2, 3)]
    result = [first, *representatives]
    if first_key != last_key:
        result.append(last)
    return [location.location() for location in result]


def _capture(row) -> Capture | None:
    wall = _read_capture_time(row["captured_at"])
    utc, verified = _capture_clock(row)
    utc = utc if verified else None
    eligible = wall is not None and row["capture_time_source"] not in {"conflict", "unavailable", "missing"}
    display = wall or utc
    if display is None:
        return None
    wall = display.replace(tzinfo=None)
    latitude, longitude = row["latitude"], row["longitude"]
    observed = None
    if latitude is not None and longitude is not None and -90 <= latitude <= 90 and -180 <= longitude <= 180:
        observed = Observation(
            row["image_id"],
            latitude,
            longitude,
            wall,
            utc,
            bool(row["visible"]) and eligible,
            verified,
            camera_counter(row),
        )
    return Capture(dict(row), wall, utc, observed, bool(row["visible"]), eligible)


def _event_candidates(captures: list[Capture]):
    group = []
    anchor = last_utc = None
    for photo in captures:
        if not photo.visible or not photo.eligible:
            # Hidden records can prevent connecting two incompatible places
            # without being disclosed through a suggestion.
            if photo.observed and anchor and _distance_km(anchor, photo.observed) > 5:
                yield group
                group, anchor, last_utc = [], None, None
            continue
        if group:
            first, previous = group[0], group[-1]
            incompatible_time = (
                photo.utc is not None and last_utc is not None and not timedelta() <= photo.utc - last_utc <= _EVENT_GAP
            )
            if (
                photo.wall - previous.wall > _EVENT_GAP
                or photo.wall - first.wall > _EVENT_SPAN
                or incompatible_time
                or (anchor and photo.observed and _distance_km(anchor, photo.observed) > 5)
            ):
                yield group
                group, anchor, last_utc = [], None, None
        group.append(photo)
        anchor = anchor or photo.observed
        last_utc = photo.utc or last_utc
    yield group


def _events(captures: list[Capture]):
    for group in _event_candidates(captures):
        if len(group) < 4:
            continue
        evidence = [capture_evidence(photo.row) for photo in group]
        if sum(1 for _ in islice(distinct_capture_indexes(evidence), 3)) == 3:
            yield Suggestion("event", tuple(group))


def _near_endpoint(interruption: Capture, endpoint: Capture) -> bool:
    return (
        interruption.row["capture_time_source"] == "local"
        and abs(interruption.wall - endpoint.wall) <= timedelta(minutes=30)
        and _distance_km(interruption.observed, endpoint.observed) <= 1
    )


def _observed_trips(stops: list[dict], photos: dict[int, Capture], guards: list[Observation]):
    guard_times = [photo.utc_time for photo in guards]
    run = []
    interrupted = []
    for stop in stops:
        if stop.get("isolated"):
            continue
        if stop["uncertain"] or not photos[int(stop["id"])].utc:
            if run:
                interrupted.extend(photos[i] for i in stop["image_ids"])
            continue
        if run:
            previous = run[-1]
            arrival = datetime.fromisoformat(stop["start_utc"])
            departure = datetime.fromisoformat(previous["end_utc"])
            gap = arrival - departure
            span = datetime.fromisoformat(stop["end_utc"]) - datetime.fromisoformat(run[0]["start_utc"])
            before = photos[int(previous["id"])].observed
            after = photos[int(stop["id"])].observed
            distance = _distance_km(before, after)
            detour = any(
                min(_distance_km(before, photo), _distance_km(after, photo)) > 20
                for photo in guards[bisect_left(guard_times, departure) : bisect_right(guard_times, arrival)]
            )
            last = next(photos[i] for i in reversed(previous["image_ids"]) if photos[i].observed)
            first = photos[int(stop["id"])]
            if (
                not plausible_leg(distance, gap)
                or (
                    interrupted
                    and (
                        previous["section"] != stop["section"]
                        or gap > timedelta(days=1)
                        or any(not (_near_endpoint(p, last) or _near_endpoint(p, first)) for p in interrupted)
                    )
                )
                or gap > timedelta(days=2)
                or detour
                or (previous["section"] != stop["section"] and distance > 20)
                or span > _TRIP_SPAN
            ):
                yield run
                run = []
        interrupted = []
        run.append(stop)
    yield run


def _day_outing(located: list[Capture]) -> bool:
    """A long leg or a documented return after a sustained stop away from home base."""
    origin = located[0].observed
    distances = [_distance_km(origin, photo.observed) for photo in located]
    if distances[-1] > 5:
        return max(distances) >= 60
    # A single distant fix surrounded by returns is weak, even on a long leg.
    if sum(km >= 60 for km in distances) >= 2:
        return True
    if max(distances) < 15:
        return False
    # Short outings need more evidence than one remote GPS reading.
    away = [photo for photo, km in zip(located, distances) if km >= 15]
    return len(away) >= 3 and away[-1].utc - away[0].utc >= timedelta(minutes=30)


def _trips(captures: list[Capture]):
    photos = {photo.id: photo for photo in captures if photo.visible and photo.eligible}
    observations = [photo.observed for photo in captures if photo.observed is not None]
    unlocated = [
        _UnlocatedCapture(
            photo.id,
            photo.wall,
            photo.utc,
            photo.visible and photo.eligible and photo.no_gps and photo.utc is not None,
            camera_counter(photo.row),
        )
        for photo in captures
        if photo.observed is None
    ]
    journey = build_journey(observations)
    _infer_stop_membership(journey, observations, unlocated)
    guards = sorted(
        (photo for photo in observations if not photo.in_area and photo.utc_time),
        key=lambda photo: photo.utc_time,
    )
    for stops in _observed_trips(journey["stops"], photos, guards):
        if not stops:
            continue
        members = tuple(photos[image_id] for stop in stops for image_id in stop["image_ids"])
        located = [photo for photo in members if photo.observed]
        evidence = [capture_evidence(p.row) for p in located]
        moments = {}
        for index in distinct_capture_indexes(evidence):
            photo = located[index]
            moments.setdefault(photo.utc, photo)
        independent = list(moments.values())
        if len(independent) < 2:
            continue
        first, last = independent[0], independent[-1]
        multi_day = (
            first.wall.date() != last.wall.date()
            and last.utc - first.utc >= timedelta(hours=6)
            and max(_distance_km(first.observed, p.observed) for p in independent) >= 15
            and (_distance_km(first.observed, last.observed) > 5 or _day_outing(independent))
        )
        if not multi_day and not _day_outing(independent):
            continue
        inferred = tuple(photo.id for photo in members if not photo.observed)
        yield Suggestion("trip", tuple(located), inferred, multi_day)


def _years(conn) -> list[int]:
    rows = conn.execute(
        f"""SELECT DISTINCT substr(i.captured_at, 1, 4) AS year FROM image i
            WHERE i.captured_at IS NOT NULL AND i.captured_at GLOB '[0-9][0-9][0-9][0-9]-*'
                AND {visible_photo_sql("i.id")}
            ORDER BY year DESC"""
    )
    return [int(row[0]) for row in rows if 1 <= int(row[0]) <= MAX_YEAR]


def _captures(conn, year: int) -> tuple[list[Capture], bool]:
    start = date.fromordinal(max(1, date(year, 1, 1).toordinal() - _CONTEXT.days))
    end = date(year + 1, 1, 1) + _CONTEXT
    rows = conn.execute(
        f"""SELECT i.id AS image_id, i.latitude, i.longitude, i.captured_at, i.captured_at_utc,
                   i.capture_time_source, i.content_hash, i.visual_hash, i.directory, i.filename,
                   {visible_photo_sql("i.id")} AS visible
            FROM image i
            WHERE i.captured_at >= ? AND i.captured_at < ?
            ORDER BY i.captured_at DESC, i.id DESC LIMIT ?""",
        (start.isoformat(), end.isoformat(), MAX_CAPTURE_ROWS + 1),
    ).fetchall()
    truncated = len(rows) > MAX_CAPTURE_ROWS
    # Keep the latest full date. The extra row can fall in the middle of a day.
    cutoff = rows[-1]["captured_at"][:10] if truncated else ""
    captures = [photo for row in reversed(rows) if row["captured_at"][:10] > cutoff and (photo := _capture(row))]
    # A geocoded photo with UTC but no display time cannot create a stop.
    # It can still contradict an apparent gap between two visible anchors.
    guards = conn.execute(
        f"""SELECT i.id AS image_id, i.latitude, i.longitude, i.captured_at, i.captured_at_utc,
                   i.capture_time_source, i.content_hash, i.visual_hash, i.directory, i.filename,
                   {visible_photo_sql("i.id")} AS visible
            FROM image i
            WHERE i.captured_at IS NULL AND i.captured_at_utc IS NOT NULL
                AND i.latitude IS NOT NULL AND i.longitude IS NOT NULL
                AND substr(i.captured_at_utc, 1, 10) >= ? AND substr(i.captured_at_utc, 1, 10) < ?
            LIMIT ?""",
        (max(start.isoformat(), cutoff), end.isoformat(), _MAX_UTC_ONLY_GUARDS + 1),
    ).fetchall()
    if len(guards) > _MAX_UTC_ONLY_GUARDS:
        # The unseen records may contradict the suggested route.
        return [], True
    if guards:
        captures.extend(photo for row in guards if (photo := _capture(row)))
        captures.sort(key=lambda photo: (photo.wall, photo.id))
    return captures, truncated


def _suggestions(captures, year: int):
    result = (*_events(captures), *_trips(captures))
    return sorted(
        (item for item in result if item.dates[0].year <= year <= item.dates[1].year),
        key=lambda item: (item.dates[1], item.kind == "trip", max(photo.wall for photo in item.members), item.id),
        reverse=True,
    )


def list_suggestions(year: int | None):
    with closing(get_conn()) as conn:
        conn.execute("BEGIN")
        years = _years(conn)
        if year is None:
            year = years[0] if years else None
        if year is None:
            return {"years": years, "year": None, "suggestions": [], "truncated": False}
        captures, truncated = _captures(conn, year)
    suggestions = _suggestions(captures, year)
    return {
        "years": years,
        "year": year,
        "suggestions": [item.summary() for item in suggestions[:MAX_SUGGESTIONS]],
        "truncated": truncated or len(suggestions) > MAX_SUGGESTIONS,
    }


def list_visits(selection: GeoPhotoSelection, year: int | None):
    """Find GPS days and intersect complete library events with their matching photo IDs."""
    where, params = photo_selection_sql(selection, require_coordinates=True)
    days = []
    years = []
    with closing(get_conn()) as conn:
        conn.execute("BEGIN")
        # Keep the full calendar even if the suggestion engine caps its capture window.
        rows = conn.execute(
            f"""SELECT substr(i.captured_at, 1, 10) AS day, COUNT(*) AS photo_count, MAX(i.id) AS cover_image_id
                FROM image i WHERE {where} AND i.captured_at IS NOT NULL
                GROUP BY day ORDER BY day DESC""",
            params,
        )
        for row in rows:
            try:
                day = date.fromisoformat(row["day"])
            except ValueError:
                continue
            if day.year > MAX_YEAR:
                continue
            if not years or years[-1] != day.year:
                years.append(day.year)
            if year is None:
                year = day.year
            if day.year == year:
                days.append(
                    {
                        "date": day.isoformat(),
                        "photo_count": row["photo_count"],
                        "cover_image_id": row["cover_image_id"],
                    }
                )
        if not days:
            return {"years": years, "year": year, "days": [], "suggestions": [], "truncated": False}

        # The same descending order and cap as _captures ensure every possible
        # member is covered, without materializing IDs for the entire library.
        matched = {
            row[0]
            for row in conn.execute(
                f"""SELECT i.id FROM image i WHERE {where} AND i.captured_at >= ? AND i.captured_at < ?
                    ORDER BY i.captured_at DESC, i.id DESC LIMIT ?""",
                (*params, date(year, 1, 1).isoformat(), date(year + 1, 1, 1).isoformat(), MAX_CAPTURE_ROWS),
            )
        }
        captures, truncated = _captures(conn, year)
    suggestions = []
    for item in _suggestions(captures, year):
        by_month = Counter(photo.wall.date().isoformat()[:7] for photo in item.members if photo.id in matched)
        if not by_month:
            continue
        if len(suggestions) == MAX_SUGGESTIONS:
            truncated = True
            break
        suggestions.append(
            {**item.summary(), "matching_count": sum(by_month.values()), "matching_months": dict(by_month)}
        )
    return {"years": years, "year": year, "days": days, "suggestions": suggestions, "truncated": truncated}


def _trusted_people(conn, photos: set[int]):
    people = defaultdict(set)
    for row in conn.execute(
        """SELECT f.image_id, m.trusted_person_id
           FROM json_each(?) selected
           JOIN face f ON f.image_id = selected.value
           JOIN face_assignment_metadata m ON m.face_id = f.id
           JOIN cluster c ON c.id = f.cluster_id AND c.person_id = m.trusted_person_id
           WHERE f.review_status = 'active' AND m.provenance IN ('manual', 'accepted')
               AND NOT EXISTS (SELECT 1 FROM face_person_rejection r
                   WHERE r.face_id=f.id AND r.person_id=m.trusted_person_id)""",
        (json.dumps(sorted(photos)),),
    ):
        people[row["image_id"]].add(row["trusted_person_id"])
    return people


def _nearby_unlocated(suggestion: Suggestion, captures: list[Capture]):
    # Optional additions must lie inside a verified time window between
    # actual members. They can never extend a group or anchor more matches.
    anchors = sorted(
        (photo for photo in suggestion.members if photo.utc and (photo.observed or suggestion.kind == "event")),
        key=lambda photo: (photo.utc, photo.id),
    )
    member_ids = {photo.id for photo in suggestion.members}
    instants = [photo.utc for photo in anchors]
    if len(anchors) < 2:
        return {}
    contradictory = sorted(
        photo.utc for photo in captures if photo.utc and photo.observed and photo.id not in member_ids
    )
    candidates = {}
    for photo in captures:
        if not photo.visible or not photo.eligible or not photo.no_gps or not photo.utc or photo.id in member_ids:
            continue
        index = bisect_left(instants, photo.utc)
        if not 0 < index < len(anchors) or instants[index] == photo.utc:
            continue
        before, after = anchors[index - 1], anchors[index]
        if after.utc - before.utc > timedelta(hours=4) or bisect_left(contradictory, before.utc) != bisect_right(
            contradictory, after.utc
        ):
            continue
        if min(photo.utc - before.utc, after.utc - photo.utc) <= timedelta(minutes=35):
            candidates[photo.id] = (before, after)
            if len(candidates) >= _MAX_OPTIONAL:
                break
    return candidates


def _matching_trips(conn, rows, *, current_year=None, current=()):
    """Look up only years with a measured candidate, one year at a time."""
    by_year = defaultdict(set)
    for row in rows.values():
        if (photo := _capture(row)) and photo.utc and photo.observed and photo.eligible and photo.wall.year <= MAX_YEAR:
            by_year[photo.wall.year].add(photo.id)
    seen = set()
    for year in sorted(by_year, key=lambda y: (-len(by_year[y]), -y))[:3]:
        trips = current if year == current_year else _trips(_captures(conn, year)[0])
        for item in trips:
            if item.kind != "trip":
                continue
            hits = by_year[year].intersection(p.id for p in item.members)
            if hits and item.id not in seen:
                seen.add(item.id)
                yield {**item.summary(), "year": year}, {p.id for p in item.members}


def find_trips(image_ids: list[int], similar: OptionalSimilarity | None = None):
    """Reverse lookup for a selection, including photos without any date."""
    with closing(get_conn()) as conn:
        conn.execute("BEGIN")
        sources = evidence_search.visible_rows(conn, set(image_ids[:_MAX_OPTIONAL]))
        matching = evidence_search.pixel_matches(conn, list(sources.values()))
        hits, status = evidence_search.neighbors(list(sources), similar)
        rows = {**sources, **matching, **evidence_search.visible_rows(conn, hits)}
        suggestions = [summary for summary, _ in _matching_trips(conn, rows)]
    return {"suggestions": suggestions[:_MAX_OPTIONAL], "search_status": status}


def _alternatives(conn, candidates, year, suggestions, selected, similar):
    """Check competing measured trips. No suggested photo becomes an anchor."""
    references = evidence_search.pixel_matches(conn, list(candidates.values()))
    by_hash = defaultdict(set)
    for row in (*references.values(), *candidates.values()):
        if row["visual_hash"]:
            by_hash[row["visual_hash"]].add(row["image_id"])
    linked = {i: {i} | by_hash[row["visual_hash"]] for i, row in candidates.items()}
    if similar:
        for i in evidence_search.sample(list(candidates), 4):
            linked[i].update(similar(i, None) or {})
    relevant = evidence_search.visible_rows(conn, set().union(*linked.values()))
    result = defaultdict(list)
    for summary, ids in _matching_trips(conn, relevant, current_year=year, current=suggestions):
        if summary["id"] == selected.id:
            continue
        for i, matches in linked.items():
            if matches.intersection(ids):
                result[i].append({key: summary[key] for key in ("id", "year", "from_date", "to_date")})
    return result


def _nearby_signals(conn, nearby, similar):
    reference_ids = {photo.id for pair in nearby.values() for photo in pair}
    people = _trusted_people(conn, reference_ids | nearby.keys()) if nearby else {}
    visual_matches = set()
    if similar:
        by_reference = defaultdict(set)
        for photo_id, anchors in nearby.items():
            for anchor in anchors:
                by_reference[anchor.id].add(photo_id)
        for reference_id, eligible in sorted(by_reference.items(), key=lambda entry: (-len(entry[1]), entry[0]))[:4]:
            visual_matches.update(set(similar(reference_id, eligible) or ()) & eligible)
    for photo_id, (before, after) in nearby.items():
        joint = people.get(photo_id, set()) & people.get(before.id, set()) & people.get(after.id, set())
        if len(joint) >= 2 and not same_capture(capture_evidence(before.row), capture_evidence(after.row)):
            yield photo_id, "people"
        if photo_id in visual_matches:
            yield photo_id, "visual"


def _optional_images(conn, suggestion, captures, suggestions, year, similar):
    anchors = [p for p in suggestion.members if p.utc]
    members = {p.id for p in suggestion.members}
    nearby = _nearby_unlocated(suggestion, captures)
    signals = defaultdict(set)
    offsets = {}
    for photo_id in suggestion.inferred_ids:
        signals[photo_id].add("time")
    for photo_id, code in _nearby_signals(conn, nearby, similar):
        signals[photo_id].update(("time", code))
    status = "unavailable"
    if suggestion.kind == "trip":
        for p in captures:
            if p.id in nearby:
                before, after = nearby[p.id]
                if evidence_search.same_sequence(before.row, p.row, after.row):
                    signals[p.id].update(("time", "sequence"))
        # Geocoded interruptions can be offered at the endpoint without
        # converting their wall reading to UTC or extending the route.
        walls = sorted(anchors, key=lambda p: p.wall)
        times = [p.wall for p in walls]
        for p in captures:
            if p.visible and p.eligible and p.observed and not p.utc:
                index = bisect_left(times, p.wall)
                if any(_near_endpoint(p, endpoint) for endpoint in walls[max(0, index - 1) : index + 1]):
                    signals[p.id].add("time")
                    if len(signals) >= _MAX_OPTIONAL:
                        break
        copies = evidence_search.pixel_matches(conn, [p.row for p in anchors])
        for i in copies:
            signals[i].add("copy")
        for i, offset in evidence_search.clock_candidates(conn, anchors, copies).items():
            signals[i].update(("clock", "sequence"))
            offsets[i] = offset
        hits, status = evidence_search.neighbors([p.id for p in anchors], similar)
        for row in evidence_search.visible_rows(conn, hits).values():
            i = row["image_id"]
            p = _capture(row)
            # Do not bypass an intervening measured location with a broad
            # scene match. Stronger pixel correspondences are marked separately.
            if hits[i] == "visual" and p and p.utc and anchors[0].utc <= p.utc <= anchors[-1].utc and i not in nearby:
                continue
            signals[i].add(hits[i])
    priority = ("copy", "variant", "clock", "people", "sequence", "visual", "time")
    order = sorted(
        signals.keys() - members, key=lambda i: (next(n for n, code in enumerate(priority) if code in signals[i]), i)
    )
    rows = evidence_search.visible_rows(conn, order[:_MAX_OPTIONAL])
    alternatives = _alternatives(conn, rows, year, suggestions, suggestion, similar) if rows else {}
    optional = []
    for i in order[:_MAX_OPTIONAL]:
        if i not in rows:
            continue
        row = rows[i]
        p = _capture(row)
        if not p or not p.utc:
            signals[i].add("missing_time")
        if row["latitude"] is None or row["longitude"] is None:
            signals[i].add("missing_location")
        if row["capture_time_source"] == "conflict" or (
            suggestion.kind == "trip"
            and p
            and p.utc
            and (
                not anchors[0].utc <= p.utc <= anchors[-1].utc
                or (i in offsets and abs((p.utc.replace(tzinfo=None) - p.wall).total_seconds() - offsets[i]) > 60)
            )
        ):
            signals[i].add("conflict")
        if alternatives.get(i):
            signals[i].add("alternative")
        optional.append(
            {
                "id": i,
                "reason": "Dieselben bestätigten Personen im selben Zeitraum"
                if "people" in signals[i]
                else "Mögliche Ergänzung",
                "evidence": sorted(signals[i]),
                "alternatives": alternatives.get(i, []),
                **({"clock_offset_seconds": offsets[i]} if i in offsets else {}),
            }
        )
    return optional, status


def get_suggestion(year: int, suggestion_id: str, similar: OptionalSimilarity | None = None):
    with closing(get_conn()) as conn:
        conn.execute("BEGIN")
        captures, _ = _captures(conn, year)
        suggestions = _suggestions(captures, year)
        suggestion = next((item for item in suggestions if item.id == suggestion_id), None)
        if suggestion is None:
            return None
        optional, status = _optional_images(conn, suggestion, captures, suggestions, year, similar)
    return {
        **suggestion.summary(),
        "image_ids": [photo.id for photo in suggestion.members],
        "optional_images": optional,
        "search_status": status,
        "inferred_ids": list(suggestion.inferred_ids),
    }
