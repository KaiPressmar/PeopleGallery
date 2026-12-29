"""Resolve discovery predicates over visible photos before paging or visual ranking."""

import json
from datetime import date

from ..db.schema import FACE_REVIEW_STATUS_ACTIVE
from .phone_analysis import _metadata, _rank, effective_kinds
from .discovery_index import _STACK_KIND, _VALID


# Use the same visible primary location for indexing, matching and display.
_SOURCE = f"""
    FROM image i
    JOIN catalog_image_location l ON l.id=(
        SELECT min(x.id) FROM catalog_image_location x WHERE x.image_id=i.id)
    LEFT JOIN discovery_choice c ON c.image_id=i.id
    LEFT JOIN discovery_index d ON d.image_id=i.id AND {_VALID}
"""
_FIELDS = f"""
    SELECT i.id,l.filename,l.directory,l.path,i.content_hash,i.captured_at captured,
        i.latitude,i.longitude, i.exif_orientation,i.raw_width width,i.raw_height height,
        EXISTS(SELECT 1 FROM image_favorite f WHERE f.image_id=i.id) favorite,
        EXISTS(SELECT 1 FROM album_photo a WHERE a.image_id=i.id) in_album,
        c.preference,c.split,c.category,
        d.kinds,d.quality,d.stack,{_STACK_KIND} AS stack_kind,
        (SELECT json_group_array(DISTINCT p.name) FROM face f JOIN cluster g ON g.id=f.cluster_id
         JOIN person p ON p.id=g.person_id WHERE f.image_id=i.id AND f.review_status=?) people
"""

_METADATA = {
    "undated": "NULLIF(i.captured_at,'') IS NULL",
    "favorite": "EXISTS(SELECT 1 FROM image_favorite f WHERE f.image_id=i.id)",
    "noAlbum": "NOT EXISTS(SELECT 1 FROM album_photo a WHERE a.image_id=i.id)",
    "noLocation": "i.latitude IS NULL OR i.longitude IS NULL",
    "stacked": f"COALESCE(c.split,0)=0 AND d.stack IS NOT NULL AND ({_STACK_KIND})!=''",
}


def categories(kinds, category, filename, directory, width, height, orientation):
    if kinds is not None:
        result = set(json.loads(kinds))
    else:
        if orientation in (5, 6, 7, 8):
            width, height = height, width
        result = _metadata(dict(filename=filename, directory=directory, width=width, height=height))
    return effective_kinds(dict(kinds=result, category=category))


def _people(clauses, params, names, mode):
    if not names:
        return
    subquery = """SELECT DISTINCT p.name FROM face f JOIN cluster g ON g.id=f.cluster_id
        JOIN person p ON p.id=g.person_id WHERE f.image_id=i.id AND f.review_status=?
        AND p.name IN (SELECT value FROM json_each(?))"""
    params.extend((FACE_REVIEW_STATUS_ACTIVE, json.dumps(names)))
    if mode == "all":
        clauses.append(f"(SELECT count(*) FROM ({subquery}))=?")
        params.append(len(set(names)))
    else:
        clauses.append(("NOT " if mode == "none" else "") + f"EXISTS({subquery})")


def candidates(conn, query, plan, *, fallback=False):
    """IDs only. No full-size images or binary signatures cross this query."""
    clauses = ["i.media_type!='video'"]
    params = []
    if query.scope == "import":
        clauses.append("""i.id IN (SELECT image_id FROM import_photo WHERE job_id=(
        SELECT id FROM import_job WHERE status='completed' ORDER BY finished_at DESC,rowid DESC LIMIT 1))""")
    if query.scope == "memories":
        today = date.today()
        clauses.append("substr(i.captured_at,6,2)=? AND substr(i.captured_at,1,4)<?")
        params.extend([today.strftime("%m"), str(today.year)])
    if query.scope in ("highlights", "memories") or (plan and plan.highlights):
        clauses.append("COALESCE(c.preference,0)>=0")
    include, exclude = set(query.include), set(query.exclude)
    literal = query.text.strip() if query.literal and not query.ocr else ""
    if plan:
        if plan.ambiguous:
            return []
        include.update(plan.include)
        exclude.update(plan.exclude)
        if plan.start:
            clauses.append("i.captured_at>=?")
            params.append(plan.start)
        if plan.end:
            clauses.append("i.captured_at<=?")
            params.append(plan.end + "~")
        if plan.months:
            clauses.append("substr(i.captured_at,6,2) IN (SELECT value FROM json_each(?))")
            params.append(json.dumps([f"{m:02d}" for m in plan.months]))
        _people(clauses, params, plan.people, "all")
        _people(clauses, params, plan.any_people, "any")
        _people(clauses, params, plan.without_people, "none")
        literal = plan.literal
        if plan.without_terms or (fallback and plan.subject):
            words = plan.subject.casefold().split() if fallback else []
            omitted = [word.casefold() for word in plan.without_terms]

            def match_words(filename, people):
                haystack = (filename + " " + people).casefold()
                return all(w in haystack for w in words) and not any(w in haystack for w in omitted)

            conn.create_function("discovery_text", 2, match_words)
            clauses.append("""discovery_text(l.filename,(SELECT coalesce(group_concat(p.name,' '),'') FROM face f
                JOIN cluster g ON g.id=f.cluster_id JOIN person p ON p.id=g.person_id
                WHERE f.image_id=i.id AND f.review_status=?))""")
            params.append(FACE_REVIEW_STATUS_ACTIVE)
    if literal:
        conn.create_function("discovery_casefold", 1, str.casefold)
        clauses.append("instr(discovery_casefold(l.filename),?)>0")
        params.append(literal.casefold())
    if include & exclude:
        return []
    for kind, predicate in _METADATA.items():
        if kind in include or kind in exclude:
            clauses.append(("NOT " if kind in exclude else "") + f"COALESCE(({predicate}),0)")
    required = include - _METADATA.keys()
    forbidden = exclude - _METADATA.keys()
    if required or forbidden:

        def match_kinds(*args):
            kinds = categories(*args)
            return required <= kinds and not forbidden.intersection(kinds)

        conn.create_function("discovery_kinds", 7, match_kinds)
        clauses.append(
            "discovery_kinds(d.kinds,c.category,l.filename,l.directory,i.raw_width,i.raw_height,i.exif_orientation)"
        )
    sql = "SELECT i.id " + _SOURCE + " WHERE " + " AND ".join(clauses) + " ORDER BY i.captured_at DESC,i.id DESC"
    return [r[0] for r in conn.execute(sql, params)]


def load_rows(conn, ids, affinity):
    if not ids:
        return []
    rows = {}
    covers = {}
    for item in conn.execute(
        _FIELDS + _SOURCE + " WHERE i.id IN (SELECT value FROM json_each(?))",
        (FACE_REVIEW_STATUS_ACTIVE, json.dumps(ids)),
    ):
        r = dict(item)
        rows[r["id"]] = r
        r["preferred"] = r["preference"] == 1
        r["dismissed"] = r["preference"] == -1
        r["split"] = bool(r["split"])
        r["favorite"] = bool(r["favorite"])
        r["people"] = json.loads(r["people"])
        kinds = categories(
            r["kinds"], r["category"], r["filename"], r["directory"], r["width"], r["height"], r["exif_orientation"]
        )
        r["quality"] = r["quality"] if r["quality"] is not None else 0.5
        if r["split"] or not r["stack"] or not r["stack_kind"]:
            r.update(stack=r["id"], stack_kind="")
        for flag, condition in (
            ("favorite", r["favorite"]),
            ("noAlbum", not r["in_album"]),
            ("noLocation", r["latitude"] is None or r["longitude"] is None),
            ("stacked", r["stack_kind"]),
            ("undated", not r["captured"]),
        ):
            if condition:
                kinds.add(flag)
        r["kinds"] = sorted(kinds)
        r["affinity"] = max(-0.1, min(0.1, sum(affinity[k] for k in kinds) * 0.015))
        # A detached exemplar and its former children must remain separate
        # while the background worker refreshes the group.
        group = (bool(r["stack_kind"]), r["stack"])
        if group not in covers or _rank(r) > _rank(covers[group]):
            covers[group] = r
    for r in rows.values():
        r["stack"] = covers[(bool(r["stack_kind"]), r["stack"])]["id"]
    return [rows[i] for i in ids if i in rows]
