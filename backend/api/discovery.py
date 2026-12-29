"""Desktop-only photo suggestions and explicit, library-scoped corrections."""

from contextlib import closing
import json
from typing import Literal

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field

from . import library
from ..services.visual_search import VisualSearchError
from ..db.schema import get_conn
from ..services.discovery import discover
from ..services.library_epoch import get_library_epoch

Kind = Literal[
    "screenshot",
    "document",
    "chat",
    "blurry",
    "dark",
    "bright",
    "portrait",
    "lowres",
    "live",
    "undated",
    "noLocation",
    "noAlbum",
    "favorite",
    "stacked",
]


class DiscoveryQuery(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    literal: bool = False
    subject: str = Field(default="", max_length=160)
    text: str = Field(default="", max_length=512)
    include: list[Kind] = Field(default_factory=list, max_length=16)
    exclude: list[Kind] = Field(default_factory=list, max_length=16)
    scope: Literal["all", "import", "memories", "highlights"] = "all"
    offset: int = Field(default=0, ge=0, le=2**31 - 1)
    count: int = Field(default=10, ge=1, le=100)
    ocr: bool = False
    personalized: bool = True


class Pause(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    library_id: str
    paused: bool


class Choice(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    library_id: str
    id: int = Field(ge=1, le=2**63 - 1)
    action: Literal["prefer", "dismiss", "split", "reset", "screenshot", "document", "chat", "personal"]
    signals: list[Kind] = Field(default_factory=list, max_length=16)


class Saved(BaseModel):
    library_id: str
    query: DiscoveryQuery
    remove: bool


def _check(epoch):
    library.get_generation()
    if epoch != get_library_epoch():
        raise HTTPException(409, "Library changed")


def create_discovery_router(semantic=None, index=None):
    router = APIRouter(prefix="/api/discovery")

    def progress(epoch):
        if index is None:
            raise HTTPException(503, "Analysis not available")
        state = index.status()
        _check(epoch)
        return dict(
            library_id=epoch,
            ready=state["processed"],
            pending=max(0, state["total"] - state["processed"]),
            unavailable=state["unavailable"],
            paused=state["paused"],
            total=state["total"],
        )

    @router.get("/status")
    def status(response: Response):
        epoch = get_library_epoch()
        _check(epoch)
        response.headers["Cache-Control"] = "no-store"
        return progress(epoch)

    @router.post("/pause")
    def pause(body: Pause):
        with library.write_lock:
            _check(body.library_id)
            if index is None:
                raise HTTPException(503, "Analysis not available")
            index.set_paused(body.paused)
        return progress(body.library_id)

    @router.post("/search")
    def search(query: DiscoveryQuery, response: Response):
        epoch = get_library_epoch()
        _check(epoch)
        try:
            result = discover(query, semantic)
        except VisualSearchError as error:
            raise HTTPException(error.status_code, error.detail) from error
        _check(epoch)
        response.headers["Cache-Control"] = "no-store"
        return dict(result, library_id=epoch)

    @router.post("/choice")
    def choice(body: Choice):
        with library.write_lock, closing(get_conn()) as conn, conn:
            _check(body.library_id)
            if not conn.execute("SELECT 1 FROM catalog_image_location WHERE image_id=?", (body.id,)).fetchone():
                raise HTTPException(404, "Photo unavailable")
            if body.action == "reset":
                conn.execute("DELETE FROM discovery_choice WHERE image_id=?", (body.id,))
            else:
                conn.execute("INSERT OR IGNORE INTO discovery_choice(image_id) VALUES (?)", (body.id,))
                if body.action in ("prefer", "dismiss"):
                    signals = sorted(
                        set(body.signals)
                        & {"portrait", "screenshot", "document", "chat", "live", "dark", "bright", "blurry", "lowres"}
                    )
                    conn.execute(
                        "UPDATE discovery_choice SET preference=?,signals=? WHERE image_id=?",
                        (1 if body.action == "prefer" else -1, json.dumps(signals), body.id),
                    )
                elif body.action == "split":
                    conn.execute("UPDATE discovery_choice SET split=1 WHERE image_id=?", (body.id,))
                else:
                    conn.execute("UPDATE discovery_choice SET category=? WHERE image_id=?", (body.action, body.id))
        if index is not None and body.action not in ("prefer", "dismiss"):
            index.wake()
        return {"ok": True}

    @router.post("/saved")
    def save(body: Saved):
        if body.query.ocr:
            raise HTTPException(422, "Text recognition queries cannot be saved")
        # Keep the byte representation of older searches so they can be removed or saved again.
        key = body.query.model_copy(update={"offset": 0}).model_dump_json(
            exclude={"literal"} if not body.query.literal else set()
        )
        with library.write_lock, closing(get_conn()) as conn, conn:
            _check(body.library_id)
            if body.remove:
                conn.execute("DELETE FROM discovery_search WHERE query=?", (key,))
            else:
                conn.execute("INSERT OR IGNORE INTO discovery_search(query) VALUES(?)", (key,))
        return {"ok": True}

    return router
