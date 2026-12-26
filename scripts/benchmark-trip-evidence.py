"""Offline trip evidence experiments. No downloads, library writes or per-photo output."""

import argparse
import json
import runpy
import sqlite3
import sys
from collections import Counter, defaultdict
from contextlib import closing
from datetime import timedelta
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


def holidays():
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

    def evaluate(rows):
        groups = [Counter(labels[p.id] for p in trip.members) for trip in _trips(rows)]
        sizes = Counter()
        for group in groups:
            sizes.update(group.keys())
        return dict(
            suggestions=len(groups),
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
        rows=counts,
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


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--public-nps", type=Path, help="Directory of public NPS WebPs from the screenshot fixture")
    parser.add_argument("--model-root", type=Path, help="Data root with the installed SigLIP 2 model")
    parser.add_argument("--catalog", type=Path, help="Opt in to aggregate, read-only evaluation of a permitted library")
    args = parser.parse_args()
    if args.public_nps and not args.model_root:
        parser.error("--public-nps requires --model-root")
    output = {"holidays": holidays(), "clock": clock_trials(), "age_simulated": age_sensitivity()}
    if args.public_nps or args.catalog:
        output["encoder"] = SEMANTIC_ENCODER_VERSION
    if args.public_nps:
        output["public"] = public_photos(args.public_nps, args.model_root)
    if args.catalog:
        output["catalog"] = catalog(args.catalog)
    print(json.dumps(output, indent=2))
