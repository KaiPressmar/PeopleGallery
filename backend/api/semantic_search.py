"""HTTP endpoints for optional, local photo search by description."""

import logging
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import date
from pathlib import Path
from threading import BoundedSemaphore
from typing import Literal, TypedDict
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field
from starlette.concurrency import run_in_threadpool

from ..models.semantic_model import (
    SEMANTIC_ARCHIVE_BYTES,
    ModelTransferPhase,
    SemanticModelBusy,
    SemanticModelDownloadError,
    SemanticModelError,
    download_semantic_model,
    semantic_model_health,
)
from ..services.geo_query import GeoPhotoSelection
from ..services.photo_search_modes import SearchMode
from ..services.visual_search import RESULT_DEPTH, VisualSearchError, VisualSearchService
from . import library
from .visual_search import PhotoPersonName, VisualSearchOptions, _with_photo_names, photo_search_scope

logger = logging.getLogger(__name__)


class _ModelOperationStatus(TypedDict):
    id: str
    method: Literal["download"]
    phase: Literal["connecting", "transferring", "installing"]
    received_bytes: int
    total_bytes: int


class _ModelOperation:
    def __init__(self):
        self.snapshot: _ModelOperationStatus = {
            "id": uuid4().hex,
            "method": "download",
            "phase": "connecting",
            "received_bytes": 0,
            "total_bytes": SEMANTIC_ARCHIVE_BYTES,
        }

    def advance(self, phase: ModelTransferPhase, received_bytes: int) -> None:
        # Replace rather than mutate: status can run in a different thread.
        self.snapshot = {**self.snapshot, "phase": phase, "received_bytes": received_bytes}


class SemanticQuery(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str = Field(min_length=1, max_length=256)
    album_id: str | None = None
    person_names: tuple[PhotoPersonName, ...] = Field(default=(), max_length=200)
    from_date: date | None = None
    to_date: date | None = None
    favorites_only: bool = False


def create_semantic_search_router(service: SearchMode | VisualSearchService, data_root: Path) -> APIRouter:
    router = APIRouter(prefix="/api/semantic-search")
    query_slot = BoundedSemaphore()
    install_slot = BoundedSemaphore()
    model_operation: _ModelOperation | None = None
    data_root = Path(data_root)

    @contextmanager
    def model_transfer() -> Iterator[_ModelOperation]:
        nonlocal model_operation
        if not install_slot.acquire(blocking=False):
            raise HTTPException(409, "Das Suchmodell wird bereits installiert.")
        try:
            model_operation = _ModelOperation()
            yield model_operation
        finally:
            model_operation = None
            install_slot.release()

    def with_model_status(status: dict) -> dict:
        health = semantic_model_health(data_root)
        return {
            **status,
            "model_installed": health == "ready",
            "model_health": health,
            "model_bytes": SEMANTIC_ARCHIVE_BYTES,
        }

    def status():
        try:
            return with_model_status(service.status())
        except VisualSearchError as error:
            raise HTTPException(error.status_code, error.detail) from error

    @router.get("/status")
    def get_status():
        result = status()
        active = model_operation
        if active is not None:
            result["model_operation"] = active.snapshot
        return result

    @router.post("/warm")
    def warm():
        """Start loading the text model and the photo vectors; returns at once."""
        if not service.enabled or semantic_model_health(data_root) != "ready":
            return {"state": "skipped"}
        return {"state": service.warm()}

    @router.patch("/status")
    def update_status(options: VisualSearchOptions):
        if options.enabled is not None and options.paused is not None:
            raise HTTPException(422, "Ändere jeweils eine Einstellung der Bildsuche.")
        if options.enabled is True and semantic_model_health(data_root) != "ready":
            raise HTTPException(409, "Installiere zuerst das Suchmodell.")
        try:
            if options.enabled is not None:
                return with_model_status(service.set_enabled(options.enabled))
            if options.paused is not None:
                return with_model_status(service.set_paused(options.paused))
            return with_model_status(service.status())
        except VisualSearchError as error:
            raise HTTPException(error.status_code, error.detail) from error

    @router.delete("/index")
    def delete_index():
        try:
            return with_model_status(service.clear_index())
        except VisualSearchError as error:
            raise HTTPException(error.status_code, error.detail) from error

    @router.post("/cleanup")
    def cleanup(request: Request):
        if request.headers.get("x-model-setup") != "1":
            raise HTTPException(400, "Bestätige die Bereinigung unter „Modelle und Suche“.")
        if not isinstance(service, SearchMode):
            raise HTTPException(409, "Es gibt keine alten Suchdateien zu entfernen.")
        try:
            return with_model_status(service.cleanup())
        except VisualSearchError as error:
            raise HTTPException(error.status_code, error.detail) from error

    @router.post("/query")
    def query(body: SemanticQuery):
        generation = library.get_generation()
        if not service.enabled:
            raise HTTPException(409, "Aktiviere zuerst die Suche nach Beschreibungen.")
        if semantic_model_health(data_root) != "ready":
            raise HTTPException(409, "Installiere zuerst das Suchmodell.")
        text = body.text.strip()
        if not text:
            raise HTTPException(422, "Gib eine Beschreibung ein.")
        if not query_slot.acquire(blocking=False):
            raise HTTPException(409, "Eine Suche nach Beschreibungen läuft bereits. Versuche es gleich erneut.")
        try:
            eligible = photo_search_scope(
                GeoPhotoSelection(
                    album_id=body.album_id,
                    from_date=body.from_date,
                    to_date=body.to_date,
                    favorites_only=body.favorites_only,
                ),
                person_names=body.person_names,
            )
            library.get_generation(generation)
            result = service.search_text(text, limit=RESULT_DEPTH, eligible_ids=eligible)
            result = _with_photo_names(service, result, generation)
            result["status"] = with_model_status(result["status"])
            return result
        except VisualSearchError as error:
            raise HTTPException(error.status_code, error.detail) from error
        finally:
            query_slot.release()

    @router.post("/model/download")
    async def download_model():
        try:
            with model_transfer() as operation:
                await run_in_threadpool(download_semantic_model, data_root, operation.advance)
                await run_in_threadpool(service.wake)
                return await run_in_threadpool(status)
        except SemanticModelDownloadError as error:
            raise HTTPException(502, str(error)) from error
        except SemanticModelBusy as error:
            raise HTTPException(409, str(error)) from error
        except SemanticModelError as error:
            raise HTTPException(422, str(error)) from error
        except OSError as error:
            logger.warning("Could not save downloaded semantic search model", exc_info=True)
            raise HTTPException(
                507, "Das Suchmodell konnte nicht gespeichert werden. Prüfe den freien Speicher."
            ) from error

    return router
