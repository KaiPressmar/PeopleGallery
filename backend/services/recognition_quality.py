"""Read local validation outcomes without exposing vectors or example IDs."""

from contextlib import closing
import json

from ..db.schema import get_conn
from .comparable_embeddings import active_embedding_space, comparable_embedding_condition


def _assessment(raw, space):
    try:
        data = json.loads(raw)
    except (ValueError, TypeError):
        return None
    if not isinstance(data, dict) or data.get("_space") != space:
        return None
    outcome = data.get("outcome")
    if outcome not in ("insufficient", "kept", "applied"):
        return None
    fields = ("checked_at", "sampled_faces", "sampled_people", "pairs")
    if not all(type(data.get(key)) is int and 0 <= data[key] < 10**11 for key in fields):
        return None
    result = {key: data[key] for key in fields}
    result["outcome"] = outcome
    if outcome != "insufficient":
        for key in ("errors_before", "errors_after"):
            if not data["pairs"] or type(data.get(key)) is not int or not 0 <= data[key] <= data["pairs"]:
                return None
            result[key] = data[key]
    return result


def recognition_quality():
    """Suggest people with only one confirmed source image in the current space."""
    space = active_embedding_space()
    with closing(get_conn()) as conn:
        conn.execute("BEGIN")
        row = conn.execute("SELECT value FROM app_settings WHERE key='adaptive_quality_v1'").fetchone()
        people = conn.execute(
            f"""SELECT p.id, p.name FROM face_assignment_metadata m
                JOIN face f ON f.id = m.face_id
                JOIN cluster c ON c.id = f.cluster_id AND c.person_id = m.trusted_person_id
                JOIN person p ON p.id = c.person_id
                WHERE f.review_status = 'active' AND length(f.embedding) = 2048
                  AND {comparable_embedding_condition(space=space)}
                  AND NOT EXISTS (SELECT 1 FROM face_person_rejection r
                                  WHERE r.face_id=f.id AND r.person_id=p.id)
                GROUP BY p.id HAVING MIN(f.image_id) = MAX(f.image_id)
                ORDER BY p.name COLLATE NOCASE, p.id LIMIT 5"""
        ).fetchall()
    return {"assessment": _assessment(row[0], space) if row else None, "people": [dict(p) for p in people]}
