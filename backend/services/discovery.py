"""Small, user-initiated discovery batches. Only explicit decisions are stored."""

import json
import os
import re
import shutil
import subprocess
from collections import Counter
from contextlib import closing
from datetime import date
from io import BytesIO
from pathlib import Path
from threading import BoundedSemaphore

from PIL import Image, ImageOps

from ..db.schema import FACE_REVIEW_STATUS_ACTIVE, get_conn
from .image_thumbnails import get_cached_image_thumbnail
from .photo_identity import RegisteredPhotoChanged, open_registered_photo
from .phone_analysis import analyze, highlights
from .live_photo import paired_ids

OCR_SLOT = BoundedSemaphore(1)
ALIASES = {
    "screenshots": "screenshot",
    "screenshot": "screenshot",
    "bildschirmfotos": "screenshot",
    "dokumente": "document",
    "documents": "document",
    "chats": "chat",
    "favoriten": "favorite",
    "favorites": "favorite",
    "hochformat": "portrait",
    "portrait": "portrait",
    "unscharf": "blurry",
    "blurry": "blurry",
    "undatiert": "undated",
    "undated": "undated",
}
SEASONS = {
    word: months
    for pair, months in (
        (("winter", "winter"), (12, 1, 2)),
        (("frühling", "spring"), (3, 4, 5)),
        (("sommer", "summer"), (6, 7, 8)),
        (("herbst", "autumn"), (9, 10, 11)),
    )
    for word in pair
}


def matches(row, text, recognized=""):
    """Match conjunctions and explicit exclusions without relaxing constraints."""
    captured = row["captured"] or ""
    names = " ".join(row["people"]).casefold()
    haystack = " ".join((row["filename"].casefold(), names, recognized.casefold()))
    exclude = False
    for word in text.casefold().split():
        if word in ("und", "and", "mit", "with", "im", "in"):
            continue
        if word in ("ohne", "without", "nicht", "not"):
            exclude = True
            continue
        if word in ALIASES:
            found = ALIASES[word] in row["kinds"]
        elif word in SEASONS:
            found = captured[5:7].isdigit() and int(captured[5:7]) in SEASONS[word]
        elif re.fullmatch(r"(?:19|20)\d\d(?:-\d\d){0,2}", word):
            found = captured.startswith(word) or word in haystack
        else:
            found = word in haystack
        if found == exclude:
            return False
        exclude = False
    return True


def read_text(row, program):
    """Pass pixels via stdin. Never put a user path or recognized text in a command or log."""
    if not program or not OCR_SLOT.acquire(blocking=False):
        return None
    try:
        try:
            source, _ = open_registered_photo(row["path"], row["content_hash"], None)
        except (OSError, RegisteredPhotoChanged):
            if not row["thumbnail"]:
                return None
            source = open(row["thumbnail"], "rb")
        with source, Image.open(source) as image:
            if image.width * image.height > 50_000_000:
                return None
            image.thumbnail((1800, 1800))
            data = BytesIO()
            ImageOps.exif_transpose(image).convert("L").save(data, format="PNG")
        result = subprocess.run(
            [program, "stdin", "stdout"],
            input=data.getvalue(),
            capture_output=True,
            timeout=5,
            check=True,
            env={**os.environ, "OMP_THREAD_LIMIT": "1"},
        )
        return result.stdout.decode("utf8", errors="replace")
    except (OSError, ValueError, Image.DecompressionBombError, subprocess.SubprocessError):
        return None
    finally:
        OCR_SLOT.release()


def batch(conn, query):
    clauses = ["i.media_type!='video'", "EXISTS(SELECT 1 FROM catalog_image_location l WHERE l.image_id=i.id)"]
    params = []
    if query.scope == "import":
        clauses.append("""i.id IN (SELECT image_id FROM import_photo WHERE job_id=(
        SELECT id FROM import_job WHERE status='completed' ORDER BY finished_at DESC,rowid DESC LIMIT 1))""")
    if query.scope == "memories":
        today = date.today()
        clauses.append("substr(i.captured_at,6,2)=? AND substr(i.captured_at,1,4)<?")
        params.extend([today.strftime("%m"), str(today.year)])
    # Apply indexed metadata constraints before limiting the expensive pixel work.
    for kind, predicate in {
        "undated": "NULLIF(i.captured_at,'') IS NULL",
        "favorite": "EXISTS(SELECT 1 FROM image_favorite f WHERE f.image_id=i.id)",
        "noAlbum": "NOT EXISTS(SELECT 1 FROM album_photo a WHERE a.image_id=i.id)",
        "noLocation": "i.latitude IS NULL OR i.longitude IS NULL",
    }.items():
        if kind in query.include:
            clauses.append(f"({predicate})")
        if kind in query.exclude:
            clauses.append(f"NOT ({predicate})")
    # Search capture ranges across the library, including earlier years outside the first batch.
    excluded = False
    for word in query.text.casefold().split():
        if word in ("without", "ohne", "not", "nicht"):
            excluded = True
            continue
        if word in ("und", "and", "mit", "with", "im", "in"):
            continue
        if not excluded and not query.ocr:
            if word in SEASONS:
                clauses.append("substr(i.captured_at,6,2) IN (?,?,?)")
                params.extend(f"{month:02d}" for month in SEASONS[word])
            elif re.fullmatch(r"(?:19|20)\d\d(?:-\d\d){0,2}", word):
                clauses.append("i.captured_at >= ? AND i.captured_at < ?")
                params.extend([word, word + "~"])
        excluded = False
    where = " AND ".join(clauses)
    total = conn.execute(f"SELECT count(*) FROM image i WHERE {where}", params).fetchone()[0]
    rows = [
        dict(r)
        for r in conn.execute(
            f"""
        WITH page AS (SELECT i.* FROM image i WHERE {where}
            ORDER BY i.captured_at DESC,i.id DESC LIMIT ? OFFSET ?)
        SELECT i.id,l.filename,l.directory,l.path,i.content_hash,i.visual_hash,i.captured_at captured,
        i.latitude,i.longitude,i.capture_time_source,i.captured_at_utc, i.exif_orientation,i.raw_width width,i.raw_height height,
        EXISTS(SELECT 1 FROM image_favorite f WHERE f.image_id=i.id) favorite,
        EXISTS(SELECT 1 FROM album_photo a WHERE a.image_id=i.id) in_album,
        c.preference,c.split,c.category,
        (SELECT json_group_array(DISTINCT p.name) FROM face f JOIN cluster g ON g.id=f.cluster_id
         JOIN person p ON p.id=g.person_id WHERE f.image_id=i.id AND f.review_status=?) people
        FROM page i JOIN catalog_image_location l ON l.id=(SELECT min(x.id) FROM catalog_image_location x WHERE x.image_id=i.id)
        LEFT JOIN discovery_choice c ON c.image_id=i.id ORDER BY i.captured_at DESC,i.id DESC
    """,
            [*params, 12 if query.ocr else 500, query.offset, FACE_REVIEW_STATUS_ACTIVE],
        )
    ]
    return rows, total


def prepare(rows):
    for r in rows:
        r["preferred"] = r["preference"] == 1
        r["dismissed"] = r["preference"] == -1
        r["split"] = bool(r["split"])
        r["favorite"] = bool(r["favorite"])
        r["people"] = json.loads(r["people"])
        if r["exif_orientation"] in (5, 6, 7, 8):
            r["width"], r["height"] = r["height"], r["width"]
        thumbnail = get_cached_image_thumbnail(r["id"], r["content_hash"], touch=False) if r["content_hash"] else None
        r["thumbnail"] = str(thumbnail) if thumbnail else None
    analyze(rows)


def live_pairs(conn, rows):
    directories = {
        r["directory"] for r in rows if Path(r["filename"]).suffix.lower() in {".jpg", ".jpeg", ".heic", ".heif"}
    }
    if not directories:
        return set()
    videos = list(
        conn.execute(
            """SELECT l.image_id,l.path,l.directory FROM catalog_image_location l
        JOIN image i ON i.id=l.image_id WHERE i.media_type='video' AND lower(substr(l.filename,-4))='.mov'
        AND l.directory IN (SELECT value FROM json_each(?)) LIMIT 500""",
            (json.dumps(sorted(directories)),),
        )
    )
    if not videos:
        return set()
    folders = {v["directory"] for v in videos}
    return paired_ids(
        [(r["id"], r["path"]) for r in rows if r["directory"] in folders] + [(v["image_id"], v["path"]) for v in videos]
    )


def discover(query, semantic=None):
    with closing(get_conn()) as conn:
        rows, total = batch(conn, query)
        decisions = list(conn.execute("SELECT preference,signals FROM discovery_choice"))
        corrections = conn.execute(
            "SELECT count(*) FROM discovery_choice WHERE category IS NOT NULL OR split=1"
        ).fetchone()[0]
        saved = [json.loads(r[0]) for r in conn.execute("SELECT query FROM discovery_search ORDER BY rowid DESC")]
        live = live_pairs(conn, rows)
    affinity = Counter()
    for preference, signals in decisions if query.personalized else ():
        for kind in json.loads(signals):
            affinity[kind] += preference
    prepare(rows)
    sizes = Counter(r["stack"] for r in rows)
    program = shutil.which("tesseract")
    failed = 0
    selected = []
    for r in rows:
        kinds = set(r["kinds"])
        for flag, condition in (
            ("favorite", r["favorite"]),
            ("noAlbum", not r["in_album"]),
            ("noLocation", r["latitude"] is None or r["longitude"] is None),
            ("stacked", sizes[r["stack"]] > 1),
            ("live", r["id"] in live),
            ("undated", not r["captured"]),
        ):
            if condition:
                kinds.add(flag)
        r["kinds"] = sorted(kinds)
        r["affinity"] = max(-0.1, min(0.1, sum(affinity[k] for k in kinds) * 0.015))
        if not kinds.issuperset(query.include) or kinds.intersection(query.exclude):
            continue
        if query.scope in ("highlights", "memories") and r["dismissed"]:
            continue
        recognized = ""
        if query.ocr:
            recognized = read_text(r, program)
            if recognized is None:
                failed += 1
                continue
        if matches(r, query.text, recognized):
            selected.append(r)
    available = semantic is not None and semantic.enabled
    if query.subject.strip():
        if available and selected:
            eligible = {r["id"]: r for r in selected}
            ranked = semantic.search_text(query.subject.strip(), limit=200, eligible_ids=set(eligible))
            selected = [eligible[item["id"]] for item in ranked["items"] if item["id"] in eligible]
        else:
            selected = []
    if query.scope in ("highlights", "memories"):
        by_id = {r["id"]: r for r in selected}
        selected = [by_id[i] for i in highlights(selected, query.count)]
    keys = "id filename captured kinds stack stack_kind quality preferred dismissed favorite split people".split()
    return dict(
        photos=[{k: r[k] for k in keys} for r in selected],
        saved=saved,
        total=total,
        scanned=len(rows),
        hasMore=query.offset + len(rows) < total,
        corrected=corrections,
        semanticAvailable=available,
        ocrAvailable=bool(program),
        ocrFailed=failed,
        reviewed=len(decisions),
        preferred=sum(p == 1 for p, _ in decisions),
        dismissed=sum(p == -1 for p, _ in decisions),
    )
