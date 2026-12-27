"""Activate model-specific comparison settings before the library workers start."""

from contextlib import closing
import json

from ..db.schema import get_conn
from ..models.embedding_space import SFACE_SPACE
from .comparable_embeddings import active_embedding_space

_PROFILE_KEYS = (
    "cluster_distance_threshold",
    "cluster_cohesion_threshold",
    "cluster_person_anchor_threshold",
    "cluster_ambiguity_margin",
    "cluster_support_ratio",
    "cluster_outlier_threshold",
    "cluster_merge_threshold",
    "cluster_person_merge_threshold",
    "cluster_profile_source",
)
_ACTIVE = "face_profile_active"


def migration_required(conn):
    return conn.execute("SELECT 1 FROM app_settings WHERE key='model_upgrade_v14'").fetchone() is not None


def activate_face_profile():
    """Never use yesterday's thresholds or candidate lists for a different model."""
    from ..models.face_model import enable_mandatory_space
    from .assignment_review import transfer_pair_confirmations

    with closing(get_conn()) as conn, conn:
        # A restore can move a library to a machine without its local model files.
        applied = conn.execute("SELECT value FROM app_settings WHERE key=?", (_ACTIVE,)).fetchone()
        if migration_required(conn) or (applied and applied[0] == "sface"):
            enable_mandatory_space()
            if applied and applied[0] == "sface":
                return
        if active_embedding_space() != SFACE_SPACE:
            return
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT value FROM app_settings WHERE key=?", (_ACTIVE,)).fetchone()
        if row and row[0] == "sface":
            return
        transfer_pair_confirmations(conn)
        profile = dict(
            conn.execute(
                "SELECT key,value FROM app_settings WHERE key IN (SELECT value FROM json_each(?))",
                (json.dumps(_PROFILE_KEYS),),
            )
        )
        conn.execute("INSERT OR REPLACE INTO app_settings VALUES(?,?)", ("face_profile_legacy", json.dumps(profile)))
        conn.executemany("DELETE FROM app_settings WHERE key=?", [(key,) for key in _PROFILE_KEYS])
        conn.execute("INSERT OR REPLACE INTO app_settings VALUES(?,?)", (_ACTIVE, "sface"))
        conn.execute("DELETE FROM cluster_person_suggestion WHERE status='pending'")
        conn.execute("DELETE FROM cluster_review_suggestion WHERE status='pending'")
        conn.execute("UPDATE face_calibration_state SET measurement=NULL")
        conn.execute("UPDATE person_suggestion_state SET generation=generation+1 WHERE id=1")
        for table in ("assignment_review", "assignment_profile_comparison"):
            conn.execute(f"DELETE FROM {table}_cached_hint")
            conn.execute(f"DELETE FROM {table}_scan")
