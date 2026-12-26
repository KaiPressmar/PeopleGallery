"""Replace stored face vectors from another model setup in the background.

Faces keep their identity: only ``embedding``, ``embedding_space`` and the
pixel-derived ``comparison_quality`` change, so clusters, people and every
recorded human decision keyed by ``face.id`` stay valid. The pending work is
derived from the library itself, so an interrupted refresh resumes after a
restart without extra state.
"""

from __future__ import annotations

import logging
import math
import sqlite3
import threading
import time
from contextlib import closing, nullcontext
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable
from uuid import uuid4

import numpy as np

from ..db.schema import get_conn
from ..models.embedding_space import SFACE_SPACE
from .background_activities import ActivityStatus, BackgroundActivity
from .comparable_embeddings import active_embedding_space
from .face_geometry import detect_upright_faces
from .face_image_quality import face_comparison_quality
from .pipeline import ImageDecodeError, ImagePreparer, SourceChangedError, try_face_processing_slot
from .storage import invalidate_image_query_cache
from .video_import import open_import_video

logger = logging.getLogger("face_manager.embedding_refresh")

EMBEDDING_REFRESH_ACTIVITY = "embedding-refresh"
MATCH_IOU = 0.5
_BATCH_IMAGES = 8
_RETRY_SECONDS = 15 * 60
_FAILURE_RETRY_SECONDS = 5 * 60
_CROP_MARGIN = 0.6
_EMBEDDING_BYTES = 512 * 4


# Restrict missing-vector backfill to the explicitly selected OpenCV model.
# Negative cache entries are discarded on any crop or source edit.
def _pending(space):
    eligible = "embedding IS NOT NULL AND embedding_space IS NOT NULL"
    if space == SFACE_SPACE:
        eligible = """(embedding IS NOT NULL OR is_manual = 1) AND review_status != 'not_face'"""
    return f"""({eligible}) AND embedding_space IS NOT ?
        AND NOT EXISTS (SELECT 1 FROM face_refresh_skip v
                        WHERE v.face_id = face.id AND v.space = ?)"""


def count_pending_faces(conn, space: str) -> int:
    return conn.execute(f"SELECT COUNT(*) FROM face WHERE {_pending(space)}", (space, space)).fetchone()[0]


def face_migration_status(*, installed: bool, legacy: bool) -> dict:
    """Read the real backlog. Inaccessible originals stay pending until reconnected."""
    from .face_model_profile import migration_required

    try:
        with closing(get_conn()) as conn:
            conn.execute("BEGIN")
            upgrading = legacy or migration_required(conn)
            pending = count_pending_faces(conn, SFACE_SPACE)
            unavailable = conn.execute(
                "SELECT COUNT(*) FROM face_refresh_skip WHERE space=?", (SFACE_SPACE,)
            ).fetchone()[0]
    except sqlite3.Error:
        return {"required": legacy, "pending": 0, "unavailable": 0, "complete": False}
    complete = installed and pending == 0
    return {
        "existing": upgrading,
        "required": upgrading and not complete,
        "pending": pending,
        "unavailable": unavailable,
        "complete": complete,
    }


def pending_image_ids(conn, space: str, after_id: int, limit: int) -> list[int]:
    """Return photos with faces outside ``space`` in image order."""
    return [
        row[0]
        for row in conn.execute(
            f"SELECT DISTINCT image_id FROM face WHERE image_id > ? AND {_pending(space)} ORDER BY image_id LIMIT ?",
            (after_id, space, space, limit),
        )
    ]


def _box(row) -> tuple[float, float, float, float] | None:
    values = tuple(row[key] for key in ("bbox_x", "bbox_y", "bbox_w", "bbox_h"))
    if all(isinstance(value, (int, float)) and math.isfinite(value) for value in values) and min(values[2:]) > 0:
        return values
    return None


def box_iou(first, second) -> float:
    x1, y1, w1, h1 = first
    x2, y2, w2, h2 = second
    width = min(x1 + w1, x2 + w2) - max(x1, x2)
    height = min(y1 + h1, y2 + h2) - max(y1, y2)
    if width <= 0 or height <= 0:
        return 0.0
    intersection = width * height
    return intersection / (w1 * h1 + w2 * h2 - intersection)


def match_faces(stored: dict[int, tuple], detected: list[tuple]) -> dict[int, int]:
    """Pair stored and detected boxes one-to-one, greedily by descending IoU."""
    pairs = sorted(
        (
            (box_iou(box, candidate), face_id, index)
            for face_id, box in stored.items()
            for index, candidate in enumerate(detected)
        ),
        key=lambda pair: (-pair[0], pair[1], pair[2]),
    )
    matches: dict[int, int] = {}
    used: set[int] = set()
    for iou, face_id, index in pairs:
        if iou < MATCH_IOU:
            break
        if face_id not in matches and index not in used:
            matches[face_id] = index
            used.add(index)
    return matches


def _valid_detections(faces) -> list[dict]:
    valid = []
    for face in faces:
        embedding = np.asarray(face.get("embedding"), dtype=np.float32).reshape(-1)
        bbox = face.get("bbox")
        norm = np.linalg.norm(embedding)
        if embedding.size * 4 != _EMBEDDING_BYTES or not np.isfinite(norm) or norm < 1e-8:
            raise ValueError("Invalid face vector returned by the selected model")
        if bbox is None or len(bbox) != 4 or not all(math.isfinite(float(value)) for value in bbox):
            continue
        valid.append({"bbox": tuple(float(value) for value in bbox), "embedding": embedding})
    return valid


def _crop_detections(model, pixels: np.ndarray, box, geometry) -> list[dict]:
    """Detect again around one stored box, where the whole photo found no match."""
    x, y, width, height = box
    image_height, image_width = pixels.shape[:2]
    opencv = getattr(model, "embedding_space", None) == SFACE_SPACE
    margin = max(width, height) * _CROP_MARGIN
    dx, dy = (width * 0.4, height * 0.4) if opencv else (margin, margin)
    left, top = max(0, math.floor(x - dx)), max(0, math.floor(y - dy))
    right = min(image_width, math.ceil(x + width + dx))
    bottom = min(image_height, math.ceil(y + height + dy))
    if right - left < 2 or bottom - top < 2:
        return []
    crop = np.ascontiguousarray(pixels[top:bottom, left:right])
    scale = 1.0
    if opencv:
        import cv2

        scale = 256 / max(crop.shape[:2])
        crop = cv2.resize(crop, None, fx=scale, fy=scale)
    crop_geometry = None if geometry is None else (geometry[0], crop.shape[1], crop.shape[0])
    return [
        {
            **face,
            "bbox": (
                face["bbox"][0] / scale + left,
                face["bbox"][1] / scale + top,
                face["bbox"][2] / scale,
                face["bbox"][3] / scale,
            ),
        }
        for face in _valid_detections(detect_upright_faces(model, crop, crop_geometry))
    ]


def _manual_match(box, candidate):
    return box_iou(box, candidate) >= 0.4 and all(
        abs((box[i] + box[i + 2] / 2) - (candidate[i] + candidate[i + 2] / 2)) <= 0.28 * box[i + 2] for i in (0, 1)
    )


class EmbeddingRefresh:
    """A low-priority, resumable worker that yields to imports and user work."""

    def __init__(
        self,
        *,
        get_model: Callable,
        generation: Callable,
        write_lock,
        work_slot=lambda: nullcontext(True),
        model_slot=try_face_processing_slot,
        activities=None,
        on_batch: Callable[[list[int]], None] | None = None,
        on_unavailable: Callable[[str], None] | None = None,
        source_available: Callable[[str], bool] = lambda _path: True,
        batch_size: int = _BATCH_IMAGES,
        retry_seconds: float = _RETRY_SECONDS,
    ):
        self._get_model = get_model
        self._generation = generation
        self._write_lock = write_lock
        self._work_slot = work_slot
        self._model_slot = model_slot
        self._activities = activities
        self._on_batch = on_batch
        self._on_unavailable = on_unavailable
        self._source_available = source_available
        self._batch_size = max(1, batch_size)
        self._retry_seconds = retry_seconds
        self._stop = threading.Event()
        self._wake = threading.Event()
        self._retry_deferred = threading.Event()
        self._lifecycle = threading.Lock()
        self._thread = None
        self._restart_on_exit = False

    @property
    def running(self) -> bool:
        with self._lifecycle:
            return self._thread is not None

    def start(self) -> None:
        with self._lifecycle:
            if self._thread is not None:
                self._restart_on_exit = self._stop.is_set()
                return
            self._start_locked()

    def _start_locked(self) -> None:
        self._restart_on_exit = False
        self._stop.clear()
        self._thread = threading.Thread(target=self._run_worker, name="embedding-refresh", daemon=True)
        self._thread.start()

    def request_stop(self) -> None:
        with self._lifecycle:
            self._restart_on_exit = False
            self._stop.set()
            self._wake.set()

    def stop(self, timeout: float = 2.0) -> bool:
        self.request_stop()
        with self._lifecycle:
            thread = self._thread
        if thread is not None:
            thread.join(timeout)
        return thread is None or not thread.is_alive()

    def wake(self) -> None:
        """Look for work again and retry photos whose source was unavailable."""
        self._retry_deferred.set()
        self._wake.set()

    def _run_worker(self) -> None:
        try:
            self._run()
        finally:
            with self._lifecycle:
                self._thread = None
                if self._restart_on_exit:
                    self._start_locked()

    def _wait(self, seconds: float | None) -> None:
        self._wake.wait(seconds)
        self._wake.clear()

    def _run(self) -> None:
        state = _Pass(self._activities)
        deferred: dict[int, float] = {}
        after_id = 0
        try:
            while not self._stop.is_set():
                if self._retry_deferred.is_set():
                    self._retry_deferred.clear()
                    deferred.clear()
                    after_id = 0
                try:
                    generation = self._generation()
                    if generation != state.generation:
                        state.finish("cancelled")
                        state = _Pass(self._activities, generation)
                        deferred.clear()
                        after_id = 0
                    # Loading the model must not hold the shared work slot.
                    if state.space is None and not self._prepare(state):
                        # Nothing to do until a library or source changes.
                        self._wait(None)
                        continue
                    with self._work_slot() as admitted:
                        if not admitted:
                            self._wait(0.25)
                            continue
                        with closing(get_conn()) as conn:
                            batch = pending_image_ids(conn, state.space, after_id, self._batch_size)
                    if not batch:
                        state.finish("completed")
                        state = _Pass(self._activities, generation)
                        after_id = 0
                        now = time.monotonic()
                        retry = min((due - now for due in deferred.values()), default=None)
                        self._wait(None if retry is None else max(1.0, retry))
                        continue
                    changed = self._refresh_batch(state, batch, deferred, generation)
                    if changed is None:
                        self._wait(0.25)
                        continue
                    after_id = changed[1]
                    if changed[0] and self._on_batch is not None:
                        self._on_batch(changed[0])
                    self._wait(0.05)
                except Exception:
                    # A library switch, an unavailable model or writer
                    # contention ends this pass. Pending faces stay recorded.
                    logger.info("Face vector refresh deferred", exc_info=True)
                    state.finish("failed")
                    state = _Pass(self._activities)
                    after_id = 0
                    self._wait(_FAILURE_RETRY_SECONDS)
        finally:
            state.finish("cancelled")

    def _prepare(self, state) -> bool:
        """Bind a pass to the active model when faces from another space remain."""
        with closing(get_conn()) as conn:
            # Load the model only for a library that can have pending faces.
            if count_pending_faces(conn, active_embedding_space()) == 0:
                return False
            model = self._get_model()
            space = getattr(model, "embedding_space", None)
            if not isinstance(space, str) or not space:
                logger.warning("The face model does not identify its embedding space; vectors stay unchanged")
                return False
            total = count_pending_faces(conn, space)
        if total:
            state.model, state.space, state.total = model, space, total
        return bool(total)

    def _refresh_batch(self, state, batch, deferred, generation):
        """Return refreshed photo ids and the last examined photo, or None to retry."""
        changed: list[int] = []
        last_id = None
        now = time.monotonic()
        for image_id in batch:
            if self._stop.is_set():
                break
            if deferred.get(image_id, 0) > now:
                last_id = image_id
                continue
            with self._work_slot() as admitted:
                if not admitted:
                    break
                outcome = self._refresh_image(state, image_id, generation)
            if outcome == "busy":
                break
            last_id = image_id
            if outcome in ("unavailable", "unverified"):
                if image_id not in deferred:
                    state.unavailable += outcome == "unavailable"
                deferred[image_id] = time.monotonic() + self._retry_seconds
                state.publish("running")
                continue
            deferred.pop(image_id, None)
            if outcome:
                changed.append(image_id)
                state.processed += outcome
                state.publish("running")
        if last_id is None:
            return None
        return changed, last_id

    def _snapshot(self, image_id: int, space: str):
        with closing(get_conn()) as conn:
            image = conn.execute(
                "SELECT content_hash, exif_orientation, raw_width, raw_height, media_type FROM image WHERE id = ?",
                (image_id,),
            ).fetchone()
            if image is None:
                return None, [], []
            paths = [
                row[0]
                for row in conn.execute(
                    """SELECT l.path FROM image_location l JOIN image i ON i.id = l.image_id
                   WHERE l.image_id = ? AND COALESCE(l.content_hash, i.content_hash) = i.content_hash
                   ORDER BY l.id""",
                    (image_id,),
                )
            ]
            faces = conn.execute(
                f"""SELECT id, bbox_x, bbox_y, bbox_w, bbox_h, video_time_ms, is_manual, review_status, embedding, embedding_space, comparison_quality, ({_pending(space)}) AS pending
                    FROM face WHERE image_id = ? ORDER BY id""",
                (space, space, image_id),
            ).fetchall()
        return image, paths, faces

    def _read_pixels(self, image, paths):
        """Decode the first registered copy whose bytes still match the photo."""
        outcome = "unverified"
        for path in paths:
            if self._stop.is_set():
                return None, None, "busy"
            if not self._source_available(path):
                outcome = "unavailable"
                continue
            try:
                hashed = ImagePreparer.hash_image(Path(path))
                if hashed.content_hash != image["content_hash"]:
                    continue
                pixels = ImagePreparer.decode(Path(path), hashed)
            except (ImageDecodeError, SourceChangedError):
                continue
            except OSError:
                if self._on_unavailable is not None:
                    self._on_unavailable(path)
                outcome = "unavailable"
                continue
            stored = tuple(image[key] for key in ("exif_orientation", "raw_width", "raw_height"))
            geometry = hashed.geometry or (stored if None not in stored else None)
            return pixels, geometry, "verified"
        return None, None, outcome

    def _read_video_updates(self, state, image, paths, faces):
        """Analyze each pending face at the timestamp of its recorded crop."""
        frames = {}
        for face in faces:
            frames.setdefault(face["video_time_ms"] or 0, []).append(face)
        outcome = "unverified"
        for path in paths:
            if self._stop.is_set():
                return "busy"
            if not self._source_available(path):
                outcome = "unavailable"
                continue
            try:
                # The canonical hash verifies any alternate file we reopen.
                with open_import_video(path, image["content_hash"], identity=None) as (video, _):
                    updates = []
                    for timestamp, frame_faces in frames.items():
                        if not any(face["pending"] for face in frame_faces):
                            continue
                        frame = video.frame_at(timestamp)
                        frame_updates = self._frame_updates(state, frame_faces, frame.pixels, None)
                        if frame_updates is None:
                            return "busy"
                        updates.extend(frame_updates)
                return updates
            except (ImageDecodeError, SourceChangedError):
                continue
            except OSError:
                if self._on_unavailable is not None:
                    self._on_unavailable(path)
                outcome = "unavailable"
        return outcome

    def _refresh_image(self, state, image_id: int, generation) -> int | str:
        """Refresh one photo; return the number of changed faces or a deferral reason."""
        image, paths, faces = self._snapshot(image_id, state.space)
        if image is None or not any(face["pending"] for face in faces):
            return 0
        if not image["content_hash"]:
            # Without a registered fingerprint a file cannot be proven to be
            # the analyzed photo. The metadata repair fills it in later.
            return "unverified"
        if image["media_type"] == "video":
            updates = self._read_video_updates(state, image, paths, faces)
            if isinstance(updates, str):
                return updates
        else:
            pixels, geometry, outcome = self._read_pixels(image, paths)
            if pixels is None:
                return outcome
            updates = self._frame_updates(state, faces, pixels, geometry)
            if updates is None:
                return "busy"
        return self._commit(state, image_id, image, faces, updates, generation)

    def _frame_updates(self, state, faces, pixels, geometry):
        pending = {face["id"]: face for face in faces if face["pending"]}
        stored = {face["id"]: box for face in faces if (box := _box(face)) is not None}
        with self._model_slot() as acquired:
            if not acquired:
                return None
            manual = {i for i, f in pending.items() if f["is_manual"] and state.space == SFACE_SPACE}
            detections = (
                []
                if len(manual) == len(pending)
                else _valid_detections(detect_upright_faces(state.model, pixels, geometry))
            )
            matches = match_faces(stored, [face["bbox"] for face in detections])
            for face_id in manual:
                matches.pop(face_id, None)
            for face_id, box in stored.items():
                if face_id not in pending or face_id in matches or self._stop.is_set():
                    continue
                # A face found with the old detector can be missed in the
                # whole photo, for example when it is small. Retry its area.
                nearby = _crop_detections(state.model, pixels, box, geometry)
                if face_id in manual:
                    if len(nearby) != 1 or face_comparison_quality(pixels, box) is not None:
                        continue
                    candidate = nearby[0]["bbox"]
                    if min(candidate[2:]) < 24 or face_comparison_quality(pixels, candidate) is not None:
                        continue
                    if not _manual_match(box, candidate) or any(
                        other != face_id and box_iou(bounds, candidate) >= 0.4 for other, bounds in stored.items()
                    ):
                        continue
                    matches[face_id] = len(detections)
                    detections.extend(nearby)
                    continue
                nearby_match = match_faces(
                    {
                        other: other_box
                        for other, other_box in stored.items()
                        if other == face_id or other not in matches
                    },
                    [face["bbox"] for face in nearby],
                ).get(face_id)
                if nearby_match is not None:
                    detections.append(nearby[nearby_match])
                    matches[face_id] = len(detections) - 1
        if self._stop.is_set():
            return None
        updates = []
        for face_id, face in pending.items():
            bounds = tuple(face[key] for key in ("bbox_x", "bbox_y", "bbox_w", "bbox_h"))
            index = matches.get(face_id)
            timestamp = face["video_time_ms"]
            if index is None:
                updates.append((None, None, False, face_id, bounds, timestamp))
                continue
            vector = detections[index]["embedding"].astype(np.float32)
            vector /= np.linalg.norm(vector) + 1e-12
            # The import derives this from the same pixels and box.
            quality = face_comparison_quality(pixels, stored[face_id])
            updates.append((vector.tobytes(), quality, True, face_id, bounds, timestamp))
        return updates

    def _commit(self, state, image_id, image, faces, updates, generation) -> int | str:
        if not self._write_lock.acquire(blocking=False):
            return "busy"
        changed = 0
        try:
            self._generation(generation)
            with closing(get_conn()) as conn, conn:
                conn.execute("PRAGMA busy_timeout = 100")
                conn.execute("BEGIN IMMEDIATE")
                current = conn.execute(
                    "SELECT content_hash, exif_orientation, raw_width, raw_height, media_type FROM image WHERE id = ?",
                    (image_id,),
                ).fetchone()
                if current is None or tuple(current) != tuple(image) or state.model.embedding_space != state.space:
                    return 0
                originals = {f["id"]: f for f in faces}
                for vector, quality, matched, face_id, bounds, timestamp in updates:
                    original = originals[face_id]
                    if not conn.execute(
                        f"""SELECT 1 FROM face WHERE id=? AND image_id=? AND {_pending(state.space)}
                            AND bbox_x IS ? AND bbox_y IS ? AND bbox_w IS ? AND bbox_h IS ?
                            AND video_time_ms IS ? AND review_status=? AND is_manual=?
                            AND embedding_space IS ? AND embedding IS ?""",
                        (
                            face_id,
                            image_id,
                            state.space,
                            state.space,
                            *bounds,
                            timestamp,
                            original["review_status"],
                            original["is_manual"],
                            original["embedding_space"],
                            original["embedding"],
                        ),
                    ).fetchone():
                        continue
                    prior = original["embedding_space"]
                    if not matched and SFACE_SPACE in (state.space, prior):
                        # Preserve the old, incompatible vector. The negative result prevents retry loops.
                        conn.execute("INSERT OR REPLACE INTO face_refresh_skip VALUES (?,?)", (face_id, state.space))
                    else:
                        conn.execute(
                            "UPDATE face SET embedding=?,embedding_space=?,comparison_quality=? WHERE id=?",
                            (
                                vector,
                                state.space if matched else None,
                                quality if matched else original["comparison_quality"],
                                face_id,
                            ),
                        )
                        conn.execute(
                            "DELETE FROM face_refresh_skip WHERE face_id=? AND space=?", (face_id, state.space)
                        )
                    changed += 1
        except sqlite3.OperationalError as error:
            if "locked" in str(error) or "busy" in str(error):
                return "busy"
            raise
        finally:
            self._write_lock.release()
        if changed:
            invalidate_image_query_cache()
        return changed


class _Pass:
    """One pass over the pending faces, published as one background activity."""

    def __init__(self, activities, generation=None):
        self.activities = activities
        self.generation = generation
        self.model = None
        self.space: str | None = None
        self.id: str | None = None
        self.total = 0
        self.processed = 0
        self.unavailable = 0

    def publish(self, status: ActivityStatus, finished_at: str | None = None) -> None:
        if self.activities is None:
            return
        if self.id is None:
            # A pass that only meets unavailable photos again stays silent.
            if not self.processed and not self.unavailable:
                return
            self.id = uuid4().hex
        self.activities.update(
            BackgroundActivity(
                self.id,
                EMBEDDING_REFRESH_ACTIVITY,
                status,
                self.processed,
                max(self.total, self.processed),
                self.unavailable,
                finished_at,
            )
        )

    def finish(self, status: ActivityStatus) -> None:
        if self.activities is None or self.id is None:
            return
        if self.processed == 0 and status != "failed":
            self.activities.discard(EMBEDDING_REFRESH_ACTIVITY, self.id)
        else:
            self.publish(status, datetime.now(timezone.utc).isoformat())
        self.id = None
