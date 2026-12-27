"""Passive health indicators. No model loads, hardware probes or repair actions."""

from contextlib import closing
from pathlib import Path
import sqlite3

from .. import models
from ..db import schema
from .import_inflight import CRASH_SKIP_THRESHOLD
from .library_epoch import get_library_epoch


def _hardware(runtime):
    if runtime is None:
        return "unknown"
    details = runtime.get_runtime_provider_details()
    if not details["provider_initialized"]:
        return "unknown"
    if details["provider_state"] == "fallback":
        # Ordinary CPU-only hardware is a supported setup.
        return "fallback" if details["provider_reason"].endswith("_failed") else "ok"
    return "ok" if details["provider_state"] == "active" else "unknown"


def _analysis(runtime):
    if runtime is None:
        return "unknown"
    status = runtime.get_analysis_timing_status()
    return status if status in ("ok", "slow") else "unknown"


def _imports(conn):
    # Don't scan the entire library or retrieve any file paths.
    counts = conn.execute("SELECT crash_count FROM import_crash ORDER BY rowid DESC LIMIT 257").fetchall()
    if any(row[0] >= CRASH_SKIP_THRESHOLD for row in counts):
        return "repeated"
    return "unknown" if len(counts) > 256 else "ok"


def _recognition(conn):
    from .adaptive_clustering import _generation, _previous_report
    from .clustering_profile import clustering_profile_is_manual
    from .comparable_embeddings import active_embedding_space

    report = _previous_report(conn, active_embedding_space())
    if (
        report.get("outcome") not in ("applied", "kept")
        or not isinstance(report.get("_holdout"), str)
        or len(report["_holdout"]) != 64
        or report.get("_generation") != _generation(conn)
        or clustering_profile_is_manual(conn)
    ):
        return "unknown"
    pairs = report.get("pairs")
    baseline = report.get("_reference_errors")
    current = report.get("errors_after")
    if type(pairs) is not int or pairs <= 0 or not all(type(v) is int and 0 <= v <= pairs for v in (baseline, current)):
        return "unknown"
    # Require at least two additional errors and a one percentage point change.
    return "declined" if current - baseline >= 2 and (current - baseline) * 100 >= pairs else "ok"


def _read(check, *args):
    try:
        return check(*args)
    except Exception:
        # A missing optional runtime or a damaged table must not hide other checks.
        return "unknown"


def collect_signals() -> dict[str, str]:
    """Return fixed status codes only, even when a library is being restored."""
    epoch = get_library_epoch()
    # Importing face_model would initialize optional native libraries on a cold start.
    runtime = getattr(models, "face_model", None)
    result = {
        "hardware": _read(_hardware, runtime),
        "analysis": _read(_analysis, runtime),
        "imports": "unknown",
        "recognition": "unknown",
    }
    try:
        uri = Path(schema.DB_PATH).resolve().as_uri() + "?mode=ro"
        with closing(sqlite3.connect(uri, uri=True, timeout=0.1)) as conn:
            if hasattr(conn, "setlimit"):  # SQLite connection limits are available on Python 3.11+.
                conn.setlimit(sqlite3.SQLITE_LIMIT_LENGTH, 64 * 1024)
            conn.execute("BEGIN")
            result["imports"] = _read(_imports, conn)
            if runtime is not None:
                result["recognition"] = _read(_recognition, conn)
    except (OSError, sqlite3.Error):
        pass
    if epoch != get_library_epoch():
        return dict.fromkeys(result, "unknown")
    return result
