"""Library-wide discovery with local intent parsing and optional visual ranking."""

import json
import os
import shutil
import subprocess
from collections import Counter
from contextlib import closing
from dataclasses import asdict
from io import BytesIO
from threading import BoundedSemaphore

from PIL import Image, ImageOps

from ..db.schema import FACE_REVIEW_STATUS_ACTIVE, get_conn
from .image_thumbnails import get_cached_image_thumbnail
from .photo_identity import RegisteredPhotoChanged, open_registered_photo
from .phone_analysis import highlights
from .discovery_language import interpret
from .discovery_query import candidates, load_rows
from .visual_search import VisualSearchError

OCR_SLOT = BoundedSemaphore(1)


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


def _plan(conn, query):
    if query.ocr or query.literal or not query.text.strip():
        return None
    names = conn.execute(
        """SELECT DISTINCT p.name FROM person p
        JOIN cluster g ON g.person_id=p.id JOIN face f ON f.cluster_id=g.id
        WHERE f.review_status=? AND EXISTS(
          SELECT 1 FROM catalog_image_location l WHERE l.image_id=f.image_id)""",
        (FACE_REVIEW_STATUS_ACTIVE,),
    )
    return interpret(query.text.strip(), (r[0] for r in names))


def _preferences(conn, personalized):
    affinity = Counter()
    reviewed = preferred = dismissed = corrected = 0
    for preference, signals, edit in conn.execute(
        "SELECT preference,signals,(category IS NOT NULL OR split=1) FROM discovery_choice"
    ):
        reviewed += 1
        preferred += preference == 1
        dismissed += preference == -1
        corrected += edit
        if personalized and preference:
            for kind in json.loads(signals):
                affinity[kind] += preference
    return affinity, dict(reviewed=reviewed, preferred=preferred, dismissed=dismissed, corrected=corrected)


def _rank_subject(semantic, subject, ids):
    if not ids:
        return []
    eligible = set(ids)
    ranked = semantic.search_text(subject, limit=200, eligible_ids=eligible)
    return [item["id"] for item in ranked["items"] if item["id"] in eligible]


def _ocr(rows, program, text):
    matched = []
    failed = 0
    for row in rows:
        digest = row["content_hash"]
        row["thumbnail"] = get_cached_image_thumbnail(row["id"], digest, touch=False) if digest else None
        recognized = read_text(row, program)
        if recognized is None:
            failed += 1
        elif all(word in recognized.casefold() for word in text.casefold().split()):
            matched.append(row)
    return matched, failed


def discover(query, semantic=None):
    available = semantic is not None and semantic.enabled
    program = shutil.which("tesseract")
    with closing(get_conn()) as conn:
        affinity, counts = _preferences(conn, query.personalized)
        saved = [json.loads(r[0]) for r in conn.execute("SELECT query FROM discovery_search ORDER BY rowid DESC")]
        plan = _plan(conn, query)
        description = plan.subject if plan else ""
        subject = " ".join(filter(None, [query.subject.strip(), description])).strip()
        fallback = bool(description and not available)
        ids = candidates(conn, query, plan, fallback=fallback)
        if subject and available:
            try:
                ids = _rank_subject(semantic, subject, ids)
            except VisualSearchError as error:
                # Model disabled or still being installed. Never discard an explicit subject filter.
                if error.status_code != 409 or query.subject.strip():
                    raise
                fallback = True
                ids = candidates(conn, query, plan, fallback=True)
        elif query.subject.strip():
            ids = []
        pick = query.scope in ("highlights", "memories") or (plan and plan.highlights)
        count = plan.count if plan and plan.count else query.count
        if pick and not query.ocr:
            pool = load_rows(conn, ids, affinity)
            if subject and available and not fallback:
                for position, row in enumerate(pool):
                    row["relevance"] = 1 - position / len(pool)
            ids = highlights(pool, count)
        elif plan and plan.count:
            ids = ids[: plan.count]
        total = len(ids)
        page = ids[query.offset : query.offset + (12 if query.ocr else 500)]
        selected = load_rows(conn, page, affinity)
    failed = 0
    if query.ocr:
        selected, failed = _ocr(selected, program, query.text)
        if pick:
            by_id = {r["id"]: r for r in selected}
            selected = [by_id[i] for i in highlights(selected, count)]
    keys = "id filename captured kinds stack stack_kind quality preferred dismissed favorite split people".split()
    return dict(
        photos=[{k: r[k] for k in keys} for r in selected],
        saved=saved,
        total=total,
        scanned=len(page),
        hasMore=query.offset + len(page) < total,
        semanticAvailable=available,
        ocrAvailable=bool(program),
        ocrFailed=failed,
        interpretation={**asdict(plan), "fallback": fallback} if plan else None,
        **counts,
    )
