"""Stream a catalog entry into caller-owned staging storage."""

import hashlib
from http.client import HTTPException
from time import monotonic
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from ..models.model_catalog import SIGLIP, Artifact


class ModelDownloadError(RuntimeError):
    """Safe message for the user, without URLs or temporary redirect tokens."""


class ModelRedirects(HTTPRedirectHandler):
    max_redirections = 2
    max_repeats = 1

    def __init__(self, host):
        self.host = host

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        try:
            dest = urlsplit(newurl)
            trusted = dest.scheme == "https" and dest.netloc in (self.host, self.host + ":443")
        except ValueError:
            trusted = False
        if not trusted:
            raise ModelDownloadError("Die Modellquelle hat auf eine unerwartete Adresse weitergeleitet.")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def _open(item, offset):
    headers = {"User-Agent": "PeopleGallery model download", "Accept-Encoding": "identity"}
    if item.url == SIGLIP.url:
        headers["Accept"] = "application/octet-stream"
    if offset:
        headers["Range"] = f"bytes={offset}-"
    opener = build_opener(ModelRedirects(item.redirect_host))
    try:
        return opener.open(Request(item.url, headers=headers), timeout=15)
    except (OSError, HTTPException):
        raise ModelDownloadError("Das Modellpaket ist gerade nicht erreichbar.") from None


def download(item: Artifact, target, progress, timeout):
    deadline = monotonic() + timeout
    digest = hashlib.sha256()
    received = 0
    progress(0)
    # Retry a broken stream once, only inside this staging operation.
    for attempt in range(2):
        with _open(item, received) as response:
            if received:
                expected = f"bytes {received}-{item.size - 1}/{item.size}"
                if response.status != 206 or response.headers.get("Content-Range") != expected:
                    raise ModelDownloadError("Der Download konnte nicht fortgesetzt werden.")
            elif response.status != 200:
                raise ModelDownloadError("Die Modellquelle hat eine unerwartete Antwort geliefert.")
            length = response.headers.get("Content-Length")
            if length is not None and length != str(item.size - received):
                raise ModelDownloadError("Die Modellquelle liefert eine Datei mit unerwarteter Größe.")
            if response.headers.get("Content-Encoding", "identity").lower() != "identity":
                raise ModelDownloadError("Die Modellquelle liefert ein unerwartetes Dateiformat.")
            while True:
                if monotonic() >= deadline:
                    raise ModelDownloadError("Das Herunterladen des Modellpakets dauerte zu lange.")
                try:
                    chunk = response.read1(min(1024 * 1024, item.size + 1 - received))
                except (OSError, HTTPException):
                    if attempt or not 0 < received < item.size:
                        raise ModelDownloadError("Der Download wurde unterbrochen.") from None
                    break
                if not chunk:
                    if received != item.size or digest.hexdigest() != item.sha256:
                        raise ModelDownloadError("Die Prüfung der Modelldatei ist fehlgeschlagen.")
                    return
                received += len(chunk)
                if received > item.size:
                    raise ModelDownloadError("Die heruntergeladene Datei ist zu groß.")
                target.write(chunk)
                digest.update(chunk)
                progress(received)
