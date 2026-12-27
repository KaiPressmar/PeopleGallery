"""Read the latest local checks without starting maintenance."""

from fastapi import APIRouter, Response

from . import library
from ..services.library_epoch import get_library_epoch
from ..services.local_health import LocalHealthWorker


def create_local_health_router(worker: LocalHealthWorker, version: str) -> APIRouter:
    router = APIRouter()

    @router.get("/api/maintenance/local-health")
    def local_health(response: Response):
        generation = library.get_generation()
        identity = get_library_epoch()
        snapshot = worker.snapshot(identity)
        library.get_generation(generation)
        response.headers["Cache-Control"] = "no-store"
        return {"library_id": identity, "version": version, **snapshot}

    return router
