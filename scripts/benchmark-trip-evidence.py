"""Offline trip evidence experiments. No downloads, user-library writes or per-photo output."""

import argparse
import json
import runpy
import sqlite3
import sys
import tracemalloc
from time import perf_counter
from collections import Counter, defaultdict
from contextlib import closing
from datetime import datetime, timedelta, timezone
from io import BytesIO
from itertools import combinations
from pathlib import Path
from statistics import median
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image, ImageOps

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend.models.semantic_model import SEMANTIC_ENCODER_VERSION, load_semantic_encoder
from backend.services.album_suggestions import _capture, _trips, _trusted_people
from backend.services.catalog_visibility import register_catalog_functions, visible_photo_sql
from backend.services.geo import extract_image_metadata
from backend.services.journey import _distance_km

ROOT = Path(__file__).resolve().parents[1]


def holidays(scale=1):
    """Replay the fixture's itinerary with actual EXIF parsing, without rendering scenery."""
    fixture = runpy.run_path(str(ROOT / "scripts/map-review-fixture.py"))
    captures = []
    labels = {}
    counts = Counter()

    def record(path, place, captured, sequence, exif, rng):
        data = BytesIO()
        Image.new("RGB", (8, 8)).save(data, "JPEG", exif=exif)
        data.seek(0)
        metadata = extract_image_metadata(data, include_timing=True)
        counts[metadata.capture_time_source] += 1
        labels[sequence] = path.parent.parent.name[:10]
        photo = _capture(dict(metadata._asdict(), image_id=sequence, visible=True))
        if photo:
            captures.append(photo)

    generate = fixture["generate"]
    generate.__globals__["write_photo"] = record
    with TemporaryDirectory() as directory:
        generate(Path(directory))
    captures.sort(key=lambda p: (p.wall, p.id))
    truth = {day for day, _, _ in fixture["TRIPS"]}

    # Repeat only for load tests. Copies of a fixture add no independent labels.
    if scale > 1:
        original = list(captures)
        original_labels = dict(labels)
        stride = max(labels) + 1
        for batch in range(1, scale):
            delta = timedelta(days=365 * 20 * batch)
            for i, label in original_labels.items():
                labels[i + batch * stride] = (batch, label)
            truth.update((batch, day) for day, _, _ in fixture["TRIPS"])
            for p in original:
                row = dict(p.row, image_id=p.id + batch * stride)
                for key in ("captured_at", "captured_at_utc"):
                    if row[key]:
                        row[key] = (datetime.fromisoformat(row[key]) + delta).isoformat()
                captures.append(_capture(row))

    def evaluate(rows):
        tracemalloc.start()
        started = perf_counter()
        trips = list(_trips(rows))
        elapsed = perf_counter() - started
        peak = tracemalloc.get_traced_memory()[1]
        tracemalloc.stop()
        groups = [Counter(labels[p.id] for p in trip.members) for trip in trips]
        # Score a suggestion against its largest true itinerary. Off-trip
        # weekends and photos borrowed from another itinerary are errors.
        correct = sum(max((group[t] for t in truth), default=0) for group in groups)
        proposed = sum(group.total() for group in groups)
        positives = sum(label in truth for label in labels.values())
        sizes = Counter()
        for group in groups:
            sizes.update(group.keys())
        return dict(
            suggestions=len(groups),
            precision=correct / proposed if proposed else None,
            recall=correct / positives,
            false_members=proposed - correct,
            missed=positives - correct,
            coverage=proposed / len(labels),
            seconds=round(elapsed, 4),
            peak_python_bytes=peak,
            found=sum(sizes[t] > 0 for t in truth),
            split=sum(sizes[t] > 1 for t in truth),
            mixed=sum(len(g) > 1 for g in groups),
            weekend_only=sum(not truth.intersection(g) for g in groups),
            trip_members=sum(g[t] for g in groups for t in truth),
        )

    # Only skip local interruptions close to BOTH measured neighbors. Do not assign them a time.
    observed = [p for p in captures if p.observed]
    skip = set()
    for a, b, d in zip(observed, observed[1:], observed[2:]):
        if (
            b.row["capture_time_source"] == "local"
            and a.utc
            and d.utc
            and timedelta() < d.utc - a.utc <= timedelta(minutes=15)
            and d.wall - a.wall <= timedelta(minutes=15)
            and max(_distance_km(b.observed, p.observed) for p in (a, d)) <= 0.1
        ):
            skip.add(b.id)
    return dict(
        rows_per_fixture=counts,
        scale=scale,
        timed_rows=len(captures),
        true_trips=len(truth),
        trip_photos=sum(t in truth for t in labels.values()),
        current=evaluate(captures),
        skipped=len(skip),
        bridge=evaluate([p for p in captures if p.id not in skip]),
    )


def vectors(images, encoder):
    values = np.stack([encoder.encode(im) for im in images])
    return values / np.linalg.norm(values, axis=1, keepdims=True)


def public_photos(folder, model):
    fixture = runpy.run_path(str(ROOT / "scripts/readme-screenshot-fixture.py"))
    photos = fixture["NPS"]
    encoder = load_semantic_encoder(model)
    originals = []
    for asset, *_ in photos:
        with Image.open(folder / (asset + ".webp")) as im:
            originals.append(im.convert("RGB"))
    gallery = vectors(originals, encoder)
    results = {}
    for mode in ("resize", "crop", "mirror_crop"):
        queries = []
        for im in originals:
            w, h = im.size
            query = im.copy() if mode == "resize" else im.crop((w // 8, h // 8, w - w // 8, h - h // 8))
            if mode == "mirror_crop":
                query = ImageOps.mirror(query)
            query.thumbnail((320, 320))
            buf = BytesIO()
            query.save(buf, "JPEG", quality=50, exif=b"")
            buf.seek(0)
            with Image.open(buf) as jpeg:
                queries.append(jpeg.convert("RGB"))
        scores = vectors(queries, encoder) @ gallery.T
        correct = scores.argmax(axis=1) == np.arange(len(photos))
        best = scores.max(axis=1)
        np.fill_diagonal(scores, -np.inf)
        other = np.sort(scores, axis=1)
        results[mode] = dict(
            queries=len(photos),
            top1=int(correct.sum()),
            correct_at_90=int((correct & (best >= 0.90)).sum()),
            wrong_at_90=int((~correct & (best >= 0.90)).sum()),
            absent_false_at_90=int((other[:, -1] >= 0.90).sum()),
            same_park_without_original=sum(photos[i][1] == photos[j][1] for i, j in enumerate(scores.argmax(axis=1))),
        )
    return results


def readonly(path):
    return sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)


def catalog(root):
    """Hide the query's date and GPS. Evaluate retrieval, NOT true trip membership."""
    with closing(readonly(root / "database.sqlite")) as db, closing(readonly(root / "photo-search-v2.sqlite")) as idx:
        db.row_factory = sqlite3.Row
        register_catalog_functions(db)
        db.execute("BEGIN")
        entries = {
            (i, h): v
            for i, h, v in idx.execute(
                "SELECT image_id,content_hash,vector FROM photo_vector WHERE encoder_version=? AND vector IS NOT NULL",
                (SEMANTIC_ENCODER_VERSION,),
            )
        }
        photos = []
        data = []
        sources = Counter()
        for row in db.execute(f"""SELECT id AS image_id,content_hash,visual_hash,capture_time_source,captured_at,
            captured_at_utc,latitude,longitude,1 AS visible FROM image i WHERE {visible_photo_sql("i.id")} ORDER BY id"""):
            sources[row["capture_time_source"] or "unknown"] += 1
            photo = _capture(row)
            if not photo or not photo.utc or not photo.observed or not photo.eligible:
                continue
            vector = entries.get((photo.id, row["content_hash"]))
            if vector:
                photos.append(photo)
                data.append(np.frombuffer(vector, dtype="<f2").astype(np.float32))
        if not photos:
            return dict(sources=sources, indexed=0)
        trusted = _trusted_people(db, {p.id for p in photos})
        # Comparator only: a current named cluster with assignment provenance is NOT explicit trust.
        people = defaultdict(set)
        for i, p in db.execute("""SELECT f.image_id,c.person_id FROM face f JOIN cluster c ON c.id=f.cluster_id
            JOIN face_assignment_metadata m ON m.face_id=f.id
            WHERE f.review_status='active' AND c.person_id IS NOT NULL AND m.provenance IN ('manual','accepted')
            AND NOT EXISTS (SELECT 1 FROM face_person_rejection r WHERE r.face_id=f.id AND r.person_id=c.person_id)"""):
            people[i].add(p)
    matrix = np.stack(data)
    matrix /= np.linalg.norm(matrix, axis=1, keepdims=True)
    ref = np.array([i for i, p in enumerate(photos) if p.id % 2 == 1], dtype=int)
    gallery = matrix[ref]
    totals = defaultdict(Counter)
    if not len(ref):
        return dict(sources=sources, indexed=len(photos), references=0)
    pair_days = defaultdict(set)
    for k in ref:
        for pair in combinations(sorted(people.get(photos[k].id, ())), 2):
            pair_days[pair].add(photos[k].utc.date())
    for i, p in enumerate(photos):
        if p.id % 2:
            continue
        scores = gallery @ matrix[i]
        for j, k in enumerate(ref):
            q = photos[k]
            if any(p.row[key] and p.row[key] == q.row[key] for key in ("content_hash", "visual_hash")) or abs(
                p.utc - q.utc
            ) <= timedelta(seconds=3):
                scores[j] = -np.inf
        shortlist = np.argsort(-scores, kind="stable")[:20]
        shortlist = [j for j in shortlist if np.isfinite(scores[j])]
        if not shortlist:
            continue

        def overlap(j):
            return len(people.get(p.id, set()) & people.get(photos[ref[j]].id, set()))

        winners = {"visual": shortlist[0]}

        # Vote only with the dated gallery; never look at the query's date here.
        def support(j):
            a = photos[ref[j]]
            return sum(
                timedelta(minutes=1) < abs(a.utc - photos[ref[k]].utc) <= timedelta(hours=2)
                and _distance_km(a.observed, photos[ref[k]].observed) <= 5
                for k in shortlist[:5]
            )

        winners["visual_consensus"] = max(shortlist[:5], key=lambda j: scores[j] + 0.02 * support(j))
        if support(shortlist[0]) >= 2:
            winners["visual_supported"] = shortlist[0]
        if people.get(p.id):

            def rare_pair(j):
                shared = people[p.id] & people.get(photos[ref[j]].id, set())
                return any(len(pair_days[pair]) <= 3 for pair in combinations(sorted(shared), 2))

            winners["people_subset_visual"] = shortlist[0]
            if overlap(shortlist[0]):
                winners["people_agree"] = shortlist[0]
            if overlap(shortlist[0]) >= 2:
                winners["pair_agrees"] = shortlist[0]
            winners["people_subset_rare"] = max(shortlist, key=lambda j: scores[j] + 0.05 * rare_pair(j))
            winners["people_subset_consensus"] = winners["visual_consensus"]
            winners["people_subset_reranked"] = max(shortlist, key=lambda j: scores[j] + 0.05 * min(2, overlap(j)))
            winners["people_subset_pair_only"] = max(shortlist, key=lambda j: scores[j] + 0.1 * (overlap(j) >= 2))
            # Separate experiment: a rough month is known, but not the day.
            month = [j for j in shortlist if photos[ref[j]].wall.strftime("%Y-%m") == p.wall.strftime("%Y-%m")]
            if month:
                winners["month_subset_unrestricted"] = shortlist[0]
                winners["month_visual"] = month[0]
                winners["month_people"] = max(month, key=lambda j: scores[j] + 0.05 * min(2, overlap(j)))
        if scores[shortlist[0]] >= 0.9:
            winners["visual_at_90"] = shortlist[0]
        for method, j in winners.items():
            q = photos[ref[j]]
            gap = abs(p.utc - q.utc)
            km = _distance_km(p.observed, q.observed)
            totals[method].update(
                queries=1,
                changed=int(j != shortlist[0]),
                near=int(gap <= timedelta(hours=24) and km <= 5),
                distant_date=int(gap > timedelta(days=30)),
                same_place_far_date=int(km <= 5 and gap > timedelta(days=30)),
            )
    return dict(sources=sources, indexed=len(photos), references=len(ref), trusted_photos=len(trusted), results=totals)


def age_sensitivity():
    """Illustrative error propagation only; no face analysis or learned age distribution."""
    rng = np.random.default_rng(42)
    trials = {}
    for noise in (2, 5):
        # Compare one query to the median implied birth year from five trusted dates.
        errors = rng.normal(0, noise, (10000, 6))
        residual = errors[:, 0] - np.median(errors[:, 1:], axis=1)
        trials[noise] = {shift: int(np.count_nonzero(np.abs(residual + shift) > 8)) for shift in (0, 1, 5, 10, 20)}
    return trials


def clock_trials():
    """First two confirmed sync pairs fit the shift; a third checks it before unseen frames."""
    result = {}
    for case, offsets in {
        "steady": [7620] * 6,
        "drift": [7620, 7640, 7660, 7680, 7700, 7720],
        "early_reset": [7620] * 2 + [11220] * 4,
        "late_reset": [7620] * 3 + [11220] * 3,
        "wrong_pair": [7620, 420, 7620, 7620, 7620, 7620],
    }.items():
        shift = median(offsets[:2])
        accepted = all(abs(o - shift) <= 60 for o in offsets[:3])
        result[case] = dict(accepted=accepted, errors_seconds=[abs(o - shift) for o in offsets[3:]] if accepted else [])
    return result


def device_trials():
    """Disjoint synthetic trips with withheld frames, unrelated senders and stripped copies."""
    from unittest.mock import patch

    from backend.db import schema
    from backend.services import album_suggestions as albums

    trials = [(2018, 127), (2020, -330), (2022, 45), (2024, -15)]
    expected = {}
    totals = Counter()
    with TemporaryDirectory() as folder, patch.object(schema, "DB_PATH", str(Path(folder) / "library.sqlite")):
        schema.init_db(scan_sources=False)
        with closing(schema.get_conn()) as conn, conn:
            for year, shift in trials:
                base = year * 100
                start = datetime(year, 1, 1, 9)
                expected[year] = {base + i for i in [10, 11, 12, 13, 14, 15]}

                def insert(i, source, counter, wall=None, pixels=None, lon=None):
                    filename = f"DSC_{counter:04}.JPG"
                    directory = f"{year}/{source}"
                    instant = wall.replace(tzinfo=timezone.utc).isoformat() if lon is not None else None
                    conn.execute(
                        """INSERT INTO image(id,path,directory,filename,latitude,longitude,captured_at,
                         captured_at_utc,capture_time_source,visual_hash) VALUES (?,?,?,?,?,?,?,?,?,?)""",
                        (
                            base + i,
                            f"{directory}/{filename}",
                            directory,
                            filename,
                            0 if lon is not None else None,
                            lon,
                            wall.isoformat() if wall else None,
                            instant,
                            "exif_original_offset" if instant else "local" if wall else "missing",
                            pixels,
                        ),
                    )

                for i, hour in enumerate((0, 3, 7)):
                    utc = start + timedelta(hours=hour)
                    key = f"{year}-{i}"
                    insert(i, "phone", i, utc, key, 0.4 * i)
                    insert(i + 10, "camera", i * 2, utc + timedelta(minutes=shift), key)
                insert(13, "camera", 3, start + timedelta(hours=3, minutes=shift + 5))
                insert(14, "chat", 0, pixels=f"{year}-1")
                # A true addition with no matching pixels and no time must count as a miss.
                insert(15, "chat", 1)
                insert(16, "unrelated", 3, start + timedelta(hours=3, minutes=shift + 5))
                insert(17, "other", 1)
        for year, shift in trials:
            trips = [s for s in albums.list_suggestions(year)["suggestions"] if s["kind"] == "trip"]
            hits = set()
            for item in trips:
                detail = albums.get_suggestion(year, item["id"])
                for photo in detail["optional_images"]:
                    hits.add(photo["id"])
                    if "clock_offset_seconds" in photo:
                        totals["estimates"] += 1
                        totals["absolute_error_seconds"] += abs(photo["clock_offset_seconds"] + shift * 60)
            totals.update(
                correct=len(hits & expected[year]), false=len(hits - expected[year]), missed=len(expected[year] - hits)
            )
            if hasattr(albums, "find_trips"):
                found = albums.find_trips([year * 100 + 14])["suggestions"]
                totals["reverse_correct"] += int([item["year"] for item in found] == [year])
                totals["reverse_unrelated"] += int(bool(albums.find_trips([year * 100 + 17])["suggestions"]))
    return dict(trips=len(trials), **totals)


def checked_clocks():
    """Each run has its own three sync moments and an independent interior frame."""
    from backend.services.trip_evidence import checked_offset

    start = datetime(2025, 1, 1, tzinfo=timezone.utc)
    results = {}
    for case, shifts in {
        "minutes": [7620] * 4,
        "half_hour": [-19800] * 4,
        "clock_change": [3600, 3600, 7200, 7200],
        "drift": [7620, 7640, 7660, 7680],
        "unseen_reset": [7620, 7620, 11220, 7620],
    }.items():
        pairs = []
        for i in (0, 1, 3):
            utc = start + timedelta(hours=i)
            pairs.append((utc.replace(tzinfo=None) + timedelta(seconds=shifts[i]), utc))
        shift = checked_offset(pairs)
        results[case] = None if shift is None else abs(shift + shifts[2])
    return results


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--scale", type=int, choices=range(1, 27), default=1, help="Repeat separated itinerary blocks for load testing"
    )
    parser.add_argument("--public-nps", type=Path, help="Directory of public NPS WebPs from the screenshot fixture")
    parser.add_argument("--model-root", type=Path, help="Data root with the installed SigLIP 2 model")
    parser.add_argument("--catalog", type=Path, help="Opt in to aggregate, read-only evaluation of a permitted library")
    args = parser.parse_args()
    if args.public_nps and not args.model_root:
        parser.error("--public-nps requires --model-root")
    output = {"holidays": holidays(args.scale), "clock": clock_trials(), "age_simulated": age_sensitivity()}
    output["devices"] = device_trials()
    if (ROOT / "backend/services/trip_evidence.py").is_file():
        output["checked_clock_absolute_error_seconds"] = checked_clocks()
    if args.public_nps or args.catalog:
        output["encoder"] = SEMANTIC_ENCODER_VERSION
    if args.public_nps:
        output["public"] = public_photos(args.public_nps, args.model_root)
    if args.catalog:
        output["catalog"] = catalog(args.catalog)
    print(json.dumps(output, indent=2))
