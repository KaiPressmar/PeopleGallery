"""Compatibility endpoints for older clients. Both searches now use SigLIP."""

from fastapi import APIRouter, HTTPException, Response

from ..models.semantic_model import semantic_model_health


def create_visual_model_setup_router(data_root) -> APIRouter:
    router = APIRouter(prefix="/api/setup/visual-model")

    @router.get("")
    def status(response: Response):
        response.headers["Cache-Control"] = "no-store"
        return {"installed": semantic_model_health(data_root) == "ready"}

    @router.post("/download")
    def download():
        raise HTTPException(410, "Installiere das gemeinsame Suchmodell unter „Modelle und Suche“.")

    return router
