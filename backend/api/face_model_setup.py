"""Explicit, local setup of the supported face recognition models."""

import logging
import tempfile
from threading import BoundedSemaphore
from http.client import HTTPException as HTTPTransportError

from fastapi import APIRouter, HTTPException, Request, Response
from starlette.concurrency import run_in_threadpool
from starlette.requests import ClientDisconnect

from ..config import get_data_root
from ..services.face_model_setup import (
    FACE_MODEL_ARCHIVE_MAX_BYTES,
    FaceModelImportError,
    FaceModelUnavailable,
    remove_managed_legacy_bundles,
)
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
    upload_slot = BoundedSemaphore()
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
        if not upload_slot.acquire(blocking=False):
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
            upload_slot.release()

    @router.post("/download")
    def download(request: Request):
        require_setup(request)
        if not upload_slot.acquire(blocking=False):
            raise HTTPException(409, "Das Gesichtsmodell wird bereits installiert.")
        try:
            activity.begin("download", "preparing", request_id=request.headers.get("x-model-setup-request-id"))
            status = install_opencv(activity.progress)
            activity.finish()
            notify(status)
            return status
        except (FaceModelImportError, FaceModelUnavailable) as error:
            activity.finish(str(error))
            raise HTTPException(422, str(error)) from error
        except (OSError, HTTPTransportError) as error:
            logger.warning("OpenCV download failed", exc_info=True)
            detail = "Die Gesichtsmodelle konnten nicht geladen werden. Prüfe Verbindung und Speicherplatz."
            activity.finish(detail)
            raise HTTPException(502, detail) from error
        finally:
            activity.finish("Das Gesichtsmodell konnte nicht eingerichtet werden.")
            upload_slot.release()

    @router.post("/import-opencv")
    async def upload_opencv(request: Request):
        require_setup(request)
        content_type = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
        if content_type not in {"application/zip", "application/x-zip-compressed", "application/octet-stream"}:
            raise HTTPException(415, "Wähle die ZIP-Datei des Gesichtsmodells.")
        length = request.headers.get("content-length")
        if length is not None:
            if not length.isascii() or not length.isdecimal() or len(length) > 16:
                raise HTTPException(422, "Die ZIP-Datei des Gesichtsmodells hat eine unerwartete Größe.")
            if int(length) > FACE_MODEL_ARCHIVE_MAX_BYTES:
                raise HTTPException(413, "Die ZIP-Datei des Gesichtsmodells ist zu groß.")
        if not upload_slot.acquire(blocking=False):
            raise HTTPException(409, "Das Gesichtsmodell wird bereits installiert.")
        try:
            expected = int(length) if length is not None else None
            activity.begin("file", "uploading", expected, request_id=request.headers.get("x-model-setup-request-id"))
            data_root = get_data_root()
            data_root.mkdir(parents=True, exist_ok=True)
            with tempfile.TemporaryFile(dir=data_root) as archive:
                received = 0
                async for part in request.stream():
                    received += len(part)
                    if received > FACE_MODEL_ARCHIVE_MAX_BYTES:
                        raise HTTPException(413, "Die ZIP-Datei des Gesichtsmodells ist zu groß.")
                    if part:
                        await run_in_threadpool(archive.write, part)
                        activity.progress("uploading", received, expected)
                activity.progress("verifying")
                status = await run_in_threadpool(install_opencv, activity.progress, archive)
            activity.finish()
            await run_in_threadpool(notify, status)
            return status
        except ClientDisconnect as error:
            detail = "Die Übertragung des Gesichtsmodells wurde abgebrochen."
            activity.finish(detail)
            raise HTTPException(400, detail) from error
        except (FaceModelImportError, FaceModelUnavailable) as error:
            activity.finish(str(error))
            raise HTTPException(422, str(error)) from error
        except OSError as error:
            logger.warning("Could not install the face model", exc_info=True)
            detail = "Das Gesichtsmodell konnte nicht gespeichert werden."
            activity.finish(detail)
            raise HTTPException(500, detail) from error
        except HTTPException as error:
            activity.finish(error.detail)
            raise
        finally:
            activity.finish("Das Gesichtsmodell konnte nicht eingerichtet werden.")
            upload_slot.release()

    return router
