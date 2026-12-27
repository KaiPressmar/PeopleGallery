"""Idle, bounded maintenance of rebuildable local data."""

from contextlib import closing, contextmanager
from dataclasses import dataclass, field
import logging
from pathlib import Path
import sqlite3
from threading import Event, Thread
import time

from ..db import schema
from ..db.connection import open_library_connection, sqlite_busy_timeout
from .health_signals import collect_signals
from .library_epoch import LibraryEpochBusyError, get_library_epoch, library_epoch_guard
from .preview_cache_budget import preview_health
from .search_keys import location_search_keys

logger = logging.getLogger(__name__)
_PAGE = 512
_MAX_CHANGES = 32
_SIGNALS = {"hardware": "fallback", "analysis": "slow", "imports": "repeated", "recognition": "declined"}


def _unknown():
    return dict.fromkeys((*_SIGNALS, "database", "search", "previews"), "unknown")


@dataclass
class _Pass:
    identity: str
    cursor: int = 0
    repaired: bool = False
    attention: bool = False
    next_scan: float = 0
    next_signals: float = 0
    checks: dict[str, str] = field(default_factory=_unknown)


def _decode(raw):
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        return raw


def _page(cursor: int, scan: bool):
    uri = Path(schema.DB_PATH).absolute().as_uri() + "?mode=ro"
    with closing(sqlite3.connect(uri, uri=True, timeout=0.05)) as conn:
        conn.execute("BEGIN")
        if schema.read_schema_version(conn) != schema.SCHEMA_VERSION:
            raise sqlite3.DatabaseError("Incompatible schema")
        if not scan:
            conn.execute("SELECT id FROM image_location LIMIT 1").fetchone()
            return [], cursor, False, False
        # Avoid materializing damaged or unexpectedly large values. Keep NULL
        # keys repairable, and skip binary, invalid UTF-8 or oversized fields.
        conn.text_factory = _decode
        rows = conn.execute(
            """SELECT id,
                      CASE WHEN length(CAST(path AS BLOB)) <= 131072 THEN path ELSE 0 END,
                      CASE WHEN length(CAST(filename AS BLOB)) <= 4096 THEN filename ELSE 0 END,
                      CASE WHEN length(CAST(search_filename_key AS BLOB)) > 16384 THEN 0 ELSE search_filename_key END,
                      CASE WHEN length(CAST(search_path_key AS BLOB)) > 524288 THEN 0 ELSE search_path_key END
               FROM image_location WHERE id > ? ORDER BY id LIMIT ?""",
            (cursor, _PAGE),
        )
        changes = []
        attention = False
        size = 0
        for location, path, name, old_name, old_path in rows:
            size += 1
            cursor = location
            if (
                not isinstance(path, str)
                or not isinstance(name, str)
                or any(key is not None and not isinstance(key, str) for key in (old_name, old_path))
            ):
                attention = True
                continue
            keys = location_search_keys(path, name)
            if keys != (old_name, old_path):
                changes.append((*keys, location, path, name, old_name, old_path))
                if len(changes) == _MAX_CHANGES:
                    return changes, cursor, False, attention
    return changes, cursor, size < _PAGE, attention


def _repair(changes):
    with sqlite_busy_timeout(50), closing(open_library_connection(schema.DB_PATH, existing_only=True)) as conn, conn:
        conn.execute("BEGIN IMMEDIATE")
        if schema.read_schema_version(conn) != schema.SCHEMA_VERSION:
            raise sqlite3.DatabaseError("Incompatible schema")
        return conn.executemany(
            """UPDATE image_location SET search_filename_key=?, search_path_key=?
               WHERE id=? AND path IS ? AND filename IS ?
               AND search_filename_key IS ? AND search_path_key IS ?""",
            changes,
        ).rowcount


class LocalHealthWorker:
    def __init__(self, library, ready, invalidate):
        self._library = library
        self._ready = ready
        self._invalidate = invalidate
        self._stop = Event()
        self._thread = None
        self._pass = _Pass("")
        self._published = ("", None, _unknown())

    def start(self):
        if self._thread and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = Thread(target=self._run, name="local-health", daemon=True)
        self._thread.start()

    def request_stop(self):
        self._stop.set()

    def stop(self, timeout=1.0):
        self.request_stop()
        if self._thread:
            self._thread.join(timeout)
        return not self._thread or not self._thread.is_alive()

    def snapshot(self, identity):
        epoch, checked_at, checks = self._published
        if epoch != identity:
            return {"checked_at": None, "checks": _unknown()}
        return {"checked_at": checked_at, "checks": checks.copy()}

    def _run(self):
        delay = 5
        while not self._stop.wait(delay):
            delay = 2
            try:
                self.tick()
            except Exception:
                # A restore may reject a read even after the initial idle check.
                logger.debug("Local checks deferred", exc_info=True)
                delay = 30

    @contextmanager
    def _access(self):
        self._library.start_read()
        try:
            yield
        finally:
            self._library.finish_read()

    def tick(self):
        now = time.monotonic()
        identity = get_library_epoch()
        if identity != self._pass.identity:
            self._pass = _Pass(identity)
        state = self._pass
        scan = now >= state.next_scan
        if not scan and now < state.next_signals:
            return
        if self._stop.is_set() or not self._ready():
            return
        checks = state.checks
        try:
            with self._access():
                changes, cursor, done, attention = _page(state.cursor, scan)
                if now >= state.next_signals:
                    signals = collect_signals()
                    for key, warning in _SIGNALS.items():
                        value = signals.get(key)
                        checks[key] = value if value in ("ok", warning) else "unknown"
                    checks["previews"] = preview_health()
                    state.next_signals = now + 60
            checks["database"] = "ok"
            if changes:
                if self._stop.is_set() or not self._ready():
                    return
                with self._access(), library_epoch_guard(interactive=True) as current:
                    if current != identity or self._stop.is_set():
                        return
                    count = _repair(changes)
                if count:
                    state.repaired = True
                    self._invalidate()
            if scan:
                state.cursor = cursor
                state.attention |= attention
                checks["search"] = "attention" if state.attention else "checking"
                if done:
                    if not state.attention:
                        checks["search"] = "repaired" if state.repaired else "ok"
                    state.cursor = 0
                    state.repaired = False
                    state.attention = False
                    state.next_scan = now + 1800
        except sqlite3.Error as exc:
            transient = any(token in str(exc).lower() for token in ("busy", "locked", "interrupt"))
            checks.update(_unknown())
            if not transient:
                checks["database"] = "attention"
            state.next_scan = state.next_signals = now + (5 if transient else 60)
        except LibraryEpochBusyError:
            return
        with library_epoch_guard(interactive=True) as current:
            if current == identity and not self._stop.is_set():
                self._published = (identity, int(time.time()), checks.copy())
