"""Desktop settings diagnostics for the currently open library."""

from fastapi import APIRouter, Response

from . import library
from ..services.recognition_quality import recognition_quality


def create_recognition_quality_router(get_epoch):
    router = APIRouter()

    @router.get("/api/settings/recognition-quality")
    def quality(response: Response):
        generation = library.get_generation()
        identity = get_epoch()
        result = recognition_quality()
        library.get_generation(generation)
        response.headers["Cache-Control"] = "no-store"
        return {"library_id": identity, **result}

    return router
