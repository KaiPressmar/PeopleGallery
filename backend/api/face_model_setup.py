"""Explicit, local setup of the supported face recognition models."""

import logging
from threading import BoundedSemaphore
from http.client import HTTPException as HTTPTransportError

from fastapi import APIRouter, HTTPException, Request, Response

from ..services.face_model_setup import (
    FaceModelUnavailable,
    remove_managed_legacy_bundles,
)
from ..services.model_download import ModelDownloadError
from ..services.model_package_activity import ModelPackageActivity
from ..services.opencv_face_setup import install_opencv, model_status

logger = logging.getLogger(__name__)


def _status():
    from ..services.embedding_refresh import face_migration_status

    status = model_status()
    status["migration"] = face_migration_status(
        installed=status["opencv_installed"], legacy=status["buffalo_installed"]
    )
    return status


def create_face_model_setup_router(on_installed=None) -> APIRouter:
    router = APIRouter(prefix="/api/setup/face-model")
    install_slot = BoundedSemaphore()
    activity = ModelPackageActivity()

    @router.get("")
    def get_status(response: Response):
        response.headers["Cache-Control"] = "no-store"
        status = {}

        def probe():
            status.update(_status())
            return status["installed"]

        snapshot = activity.status(probe)
        return {**status, **snapshot}

    def require_setup(request):
        if request.headers.get("x-model-setup") != "1":
            raise HTTPException(400, "Starte den Vorgang unter „Modelle und Suche“.")

    def notify(status):
        if on_installed and not status["restart_required"]:
            try:
                on_installed()
            except Exception:
                logger.exception("Could not wake the face analysis worker")

    @router.post("/cleanup")
    def cleanup(request: Request):
        require_setup(request)
        if not install_slot.acquire(blocking=False):
            raise HTTPException(409, "Das Gesichtsmodell wird bereits eingerichtet.")
        try:
            status = _status()
            migration = status["migration"]
            if not status["opencv_installed"] or not migration["complete"] or migration["pending"]:
                raise HTTPException(409, "Warte, bis alle Gesichter mit OpenCV abgeglichen sind.")
            removed = remove_managed_legacy_bundles()
            return {**_status(), "removed_bundles": removed}
        except OSError as error:
            raise HTTPException(500, "Die bisherigen Modelldateien konnten nicht entfernt werden.") from error
        finally:
            install_slot.release()

    @router.post("/download")
    def download(request: Request):
        require_setup(request)
        if not install_slot.acquire(blocking=False):
            raise HTTPException(409, "Das Gesichtsmodell wird bereits installiert.")
        try:
            activity.begin("download", "preparing", request_id=request.headers.get("x-model-setup-request-id"))
            status = install_opencv(activity.progress)
            activity.finish()
            notify(status)
            return status
        except (ModelDownloadError, FaceModelUnavailable) as error:
            activity.finish(str(error))
            raise HTTPException(422, str(error)) from error
        except (OSError, HTTPTransportError) as error:
            logger.warning("OpenCV download failed", exc_info=True)
            detail = "Die Gesichtsmodelle konnten nicht geladen werden. Prüfe Verbindung und Speicherplatz."
            activity.finish(detail)
            raise HTTPException(502, detail) from error
        finally:
            activity.finish("Das Gesichtsmodell konnte nicht eingerichtet werden.")
            install_slot.release()

    return router
