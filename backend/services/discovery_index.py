"""Resumable, local discovery evidence. Each work slot admits one small batch."""

from __future__ import annotations

import json
import logging
import threading
import time
from contextlib import closing, nullcontext
from datetime import datetime

import numpy as np

from ..db.schema import get_conn
from .capture_evidence import capture_evidence
from .image_thumbnails import get_cached_image_thumbnail, warm_missing_image_thumbnails
from .live_photo import content_identifier
from .phone_analysis import analyze_photo, effective_kinds

logger = logging.getLogger(__name__)
_VERSION = 1
_RETRY = 3600
_PAUSE = "discovery_paused"
_LOCATION = """JOIN catalog_image_location l ON l.id=(
    SELECT min(x.id) FROM catalog_image_location x WHERE x.image_id=i.id)"""
_HAS_MOVIE = "EXISTS(SELECT 1 FROM discovery_motion m WHERE m.directory=l.directory AND m.live_id IS NOT NULL)"
_INPUTS = f"""json_array(l.id, i.raw_width,i.raw_height,i.exif_orientation,
    i.captured_at,i.captured_at_utc,i.capture_time_source,c.category,coalesce(c.split,0),{_HAS_MOVIE})"""
_FROM = f"""FROM image i {_LOCATION}
    LEFT JOIN discovery_choice c ON c.image_id=i.id
    LEFT JOIN discovery_index d ON d.image_id=i.id"""
_VALID = f"""d.version={_VERSION} AND d.content_hash IS i.content_hash AND d.visual_hash IS i.visual_hash
    AND d.directory=l.directory AND d.filename=l.filename AND d.stack IS NOT NULL AND d.inputs={_INPUTS}"""
# Catalog visibility can change while the worker is paused. Never expose a hidden peer.
_STACK_KIND = """CASE WHEN d.stack_kind!='' AND EXISTS(
    SELECT 1 FROM discovery_index peer
    WHERE peer.stack=d.stack AND peer.image_id!=d.image_id
      AND EXISTS(SELECT 1 FROM catalog_image_location visible WHERE visible.image_id=peer.image_id)
    ) THEN d.stack_kind ELSE '' END"""
_PHOTO = f"""SELECT i.id, i.content_hash, i.visual_hash, l.filename, l.directory, l.path,
    i.raw_width width, i.raw_height height, i.exif_orientation, i.captured_at, i.captured_at_utc,
    i.capture_time_source, c.category, coalesce(c.split,0) split, {_HAS_MOVIE} has_movie, {_INPUTS} inputs
    {_FROM} WHERE i.media_type!='video'"""
_MOTION = f"""SELECT i.id,i.content_hash,l.filename,l.directory,l.path
    FROM image i {_LOCATION} LEFT JOIN discovery_motion m ON m.image_id=i.id
    WHERE i.media_type='video' AND lower(substr(l.filename,-4))='.mov'"""


def _paused(conn):
    return bool(conn.execute("SELECT 1 FROM app_settings WHERE key=? AND value='1'", (_PAUSE,)).fetchone())


def _signature(row):
    """Shortlist visually similar anchors by a small luminance hash, then compare full samples."""
    sample = analyze_photo(row)
    if row["split"] or effective_kinds(row) & {"document", "screenshot"} or sample is None:
        return None, None
    blocks = sample.reshape(4, 3, 4, 3, 3).mean(axis=(1, 3, 4))
    bucket = int.from_bytes(np.packbits(blocks > blocks.mean()).tobytes(), "big")
    return sample.astype(np.uint8).tobytes(), bucket


def _match(conn, row):
    """Never use another member as the next visual anchor, even across batches."""
    if row["split"]:
        return row["id"], ""
    for field in ("content_hash", "visual_hash"):
        if row[field]:
            copy = conn.execute(
                f"SELECT stack FROM discovery_index WHERE {field}=? AND split=0 AND stack IS NOT NULL LIMIT 1",
                (row[field],),
            ).fetchone()
            if copy:
                return copy[0], "copy"
    if row["signature"]:
        sample = np.frombuffer(row["signature"], dtype=np.uint8).astype(np.int16)
        instant = row["instant"]
        # Bound both candidate sets even in a long sequence of almost uniform frames.
        candidates = []
        if instant is not None:
            candidates = conn.execute(
                """SELECT image_id,signature,'burst' FROM discovery_index
            WHERE instant BETWEEN ? AND ? AND directory=? AND signature IS NOT NULL
            AND image_id=stack LIMIT 96""",
                (instant - 3, instant + 3, row["directory"]),
            ).fetchall()
        candidates += conn.execute(
            """SELECT image_id,signature,'variant' FROM discovery_index
            WHERE bucket=? AND image_id=stack ORDER BY image_id DESC LIMIT 96""",
            (row["bucket"],),
        ).fetchall()
        closest = 1000
        match = None
        for anchor, raw, kind in candidates:
            if len(raw) != len(sample):
                continue
            distance = np.abs(sample - np.frombuffer(raw, dtype=np.uint8)).mean()
            if distance < closest and distance <= (14 if kind == "burst" else 4):
                closest = distance
                match = anchor, kind
        if match:
            return match
    return row["id"], ""


def _store(conn, row):
    # Deleting an obsolete anchor clears references via the self-referencing foreign key.
    conn.execute("DELETE FROM discovery_index WHERE image_id=?", (row["id"],))
    anchor, kind = _match(conn, row)
    row["stack"] = anchor
    row["stack_kind"] = kind
    row["version"] = _VERSION
    if (
        row["live_id"]
        and conn.execute(
            "SELECT 1 FROM discovery_motion WHERE live_id=? AND directory=?", (row["live_id"], row["directory"])
        ).fetchone()
    ):
        row["kinds"].append("live")
    row["kinds"] = json.dumps(row["kinds"])
    conn.execute(
        """INSERT INTO discovery_index
       (image_id,content_hash,visual_hash,version,filename,directory,inputs,quality,kinds,signature,bucket,
        instant,stack,stack_kind,split,unavailable,retry_after,live_id)
       VALUES (:id,:content_hash,:visual_hash,:version,:filename,:directory,:inputs,:quality,:kinds,:signature,
       :bucket,:instant,:stack,:stack_kind,:split,:unavailable,:retry_after,:live_id)""",
        row,
    )
    if kind:
        conn.execute("UPDATE discovery_index SET stack_kind=? WHERE image_id=? AND stack_kind=''", (kind, anchor))


def _store_motion(conn, row):
    old = conn.execute("SELECT live_id FROM discovery_motion WHERE image_id=?", (row["id"],)).fetchone()
    conn.execute(
        """INSERT OR REPLACE INTO discovery_motion(image_id,content_hash,directory,filename,live_id,retry_after)
       VALUES(:id,:content_hash,:directory,:filename,:live_id,:retry_after)""",
        row,
    )
    conn.execute("DELETE FROM discovery_index WHERE live_id IN (?,?)", (old[0] if old else None, row["live_id"]))


class DiscoveryIndex:
    def __init__(
        self, *, generation, write_lock, work_slot=lambda: nullcontext(True), source_available=lambda path: True
    ):
        self._generation = generation
        self._write_lock = write_lock
        self._work_slot = work_slot
        self._available = source_available
        self._stop = threading.Event()
        self._wake = threading.Event()
        self._active = threading.Event()
        self._lock = threading.Lock()
        self._thread = None
        self._restart = False
        self._retry_requested = threading.Event()
        self._rewind = threading.Event()
        self._retry = False
        self._after = 0
        self._motion = True
        self._previous = None

    def status(self):
        with closing(get_conn()) as conn:
            total, processed, unavailable = conn.execute(f"""SELECT count(*),
                count(*) FILTER(WHERE {_VALID}),count(*) FILTER(WHERE d.unavailable AND {_VALID})
                {_FROM} WHERE i.media_type!='video'""").fetchone()
            return dict(
                total=total,
                processed=processed,
                unavailable=unavailable,
                paused=_paused(conn),
                running=self._active.is_set(),
            )

    def set_paused(self, paused):
        """The caller holds the library write gate and checks the expected library."""
        with closing(get_conn()) as conn, conn:
            conn.execute("INSERT OR REPLACE INTO app_settings(key,value) VALUES(?,?)", (_PAUSE, str(int(paused))))
        self.wake()

    def wake(self, *, retry=False):
        if retry:
            self._retry_requested.set()
        self._rewind.set()
        self._wake.set()

    def start(self):
        with self._lock:
            if self._thread is None:
                self._start_locked()
            elif self._stop.is_set():
                self._restart = True

    def _start_locked(self):
        self._restart = False
        self._stop.clear()
        self._previous = None
        self._thread = threading.Thread(target=self._run, name="photo-discovery", daemon=True)
        self._thread.start()

    def request_stop(self):
        with self._lock:
            self._restart = False
            self._stop.set()
            self._wake.set()

    def stop(self, timeout=2):
        self.request_stop()
        with self._lock:
            thread = self._thread
        if thread:
            thread.join(timeout)
        return not thread or not thread.is_alive()

    def _run(self):
        try:
            while not self._stop.is_set():
                self._wake.clear()
                try:
                    with self._work_slot() as admitted:
                        delay = (0.04 if self.step() else 60) if admitted else 0.75
                except Exception:
                    logger.debug("Discovery scan deferred", exc_info=True)
                    delay = 5
                self._wake.wait(delay)
        finally:
            with self._lock:
                self._thread = None
                if self._restart:
                    self._start_locked()

    def _prune_hidden(self, conn, generation):
        # Look up obsolete rows before reserving the writer. Recheck just these IDs on publication.
        for table in ("discovery_index", "discovery_motion"):
            hidden = f"NOT EXISTS(SELECT 1 FROM catalog_image_location x WHERE x.image_id={table}.image_id)"
            stale = [r[0] for r in conn.execute(f"SELECT image_id FROM {table} WHERE {hidden} LIMIT 256")]
            if stale:
                if not self._write_lock.acquire(timeout=0.1):
                    return True
                try:
                    if self._stop.is_set() or self._generation() != generation:
                        return True
                    with conn:
                        conn.execute("PRAGMA busy_timeout=100")
                        conn.execute("BEGIN IMMEDIATE")
                        if not _paused(conn):
                            conn.execute(
                                f"DELETE FROM {table} WHERE image_id IN (SELECT value FROM json_each(?)) AND {hidden}",
                                (json.dumps(stale),),
                            )
                finally:
                    self._write_lock.release()
                return True
        return False

    def _pending(self, conn, limit):
        cutoff = int(time.time()) + (_RETRY if self._retry else 0)
        if self._motion:
            sql = (
                _MOTION
                + """ AND i.id>? AND (m.image_id IS NULL OR m.content_hash IS NOT i.content_hash
                OR m.directory!=l.directory OR m.filename!=l.filename OR m.retry_after BETWEEN 1 AND ?)
                ORDER BY i.id LIMIT ?"""
            )
        else:
            sql = (
                _PHOTO
                + f""" AND i.id>? AND (d.image_id IS NULL OR NOT ({_VALID})
                OR d.retry_after BETWEEN 1 AND ?) ORDER BY i.id LIMIT ?"""
            )
        return [dict(row) for row in conn.execute(sql, (self._after, cutoff, limit))]

    def _prepare(self, row, generation):
        def current():
            return not self._stop.is_set() and self._generation() == generation

        row["live_id"] = None
        row["retry_after"] = 0
        # Do not open the original for a still that has no possible companion.
        if self._motion or row["has_movie"]:
            if self._available(row["path"]):
                try:
                    row["live_id"] = content_identifier(row["path"])
                except (OSError, ValueError, OverflowError):
                    row["retry_after"] = int(time.time()) + _RETRY
            else:
                row["retry_after"] = int(time.time()) + _RETRY
        if not self._motion:
            digest = row["content_hash"]
            thumbnail = None
            if digest:
                thumbnail = get_cached_image_thumbnail(row["id"], digest, touch=False)
                if thumbnail is None:
                    warm_missing_image_thumbnails(
                        after_image_id=0,
                        can_continue=current,
                        source_available=lambda path: path == row["path"] and self._available(path),
                        image_ids=(row["id"],),
                    )
                    thumbnail = get_cached_image_thumbnail(row["id"], digest, touch=False)
            if thumbnail is None:
                row["retry_after"] = int(time.time()) + _RETRY
            row["unavailable"] = int(thumbnail is None)
            row["thumbnail"] = thumbnail
            if row["exif_orientation"] in (5, 6, 7, 8):
                row["width"], row["height"] = row["height"], row["width"]
            row["signature"], row["bucket"] = _signature(row)
            instant = capture_evidence(row).instant
            row["instant"] = (
                (instant - datetime(1970, 1, 1, tzinfo=instant.tzinfo)).total_seconds() if instant else None
            )

    def step(self, limit=12):
        """Resume by primary key. Recheck every input under a short writer transaction."""
        generation = self._generation()
        if self._previous != generation or self._rewind.is_set():
            self._rewind.clear()
            self._previous = generation
            self._retry = self._retry_requested.is_set()
            self._retry_requested.clear()
            self._after = 0
            self._motion = True
        with closing(get_conn()) as conn:
            if _paused(conn):
                return False
            if self._motion and not self._after and self._prune_hidden(conn, generation):
                return True
            rows = self._pending(conn, limit)
            if not rows and self._motion:
                self._motion = False
                self._after = 0
                rows = self._pending(conn, limit)
        if not rows:
            # A correction or deleted anchor may have invalidated an earlier row.
            repeat = self._after > 0
            self._motion = True
            self._retry = False
            self._after = 0
            return repeat
        self._active.set()
        try:
            inputs = [row.copy() for row in rows]
            for row in rows:
                if self._stop.is_set() or self._generation() != generation:
                    return True
                self._prepare(row, generation)
            if not self._write_lock.acquire(timeout=0.1):
                return True
            try:
                if self._stop.is_set() or self._generation() != generation:
                    return True
                with closing(get_conn()) as conn, conn:
                    conn.execute("PRAGMA busy_timeout=100")
                    conn.execute("BEGIN IMMEDIATE")
                    if _paused(conn):
                        return False
                    sql = (_MOTION if self._motion else _PHOTO) + " AND i.id=?"
                    for row, previous in zip(rows, inputs):
                        check = conn.execute(sql, (row["id"],)).fetchone()
                        if check and dict(check) == previous:
                            (_store_motion if self._motion else _store)(conn, row)
                self._after = rows[-1]["id"]
            finally:
                self._write_lock.release()
            return True
        finally:
            self._active.clear()
