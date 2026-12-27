import hashlib
import unittest
from dataclasses import replace
from io import BytesIO
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request

from backend.models.model_catalog import OPENCV, SIGLIP
from backend.services.model_download import ModelDownloadError, ModelRedirects, download


class Stream(BytesIO):
    def __init__(self, content, status=200, **headers):
        super().__init__(content)
        self.headers = headers
        self.status = status


class Interrupted(Stream):
    def read1(self, size):
        if self.tell():
            raise ConnectionResetError()
        return super().read1(size)


class ModelDownloadTest(unittest.TestCase):
    @patch("backend.services.model_download.build_opener")
    def test_github_asset_requires_binary_response_and_has_no_fallback(self, factory):
        fetch = factory.return_value.open
        for item, accept in [(SIGLIP, "application/octet-stream"), (OPENCV["detection"], None)]:
            with self.subTest(source=item.url):
                fetch.reset_mock()
                with BytesIO() as body:
                    fetch.side_effect = [HTTPError(item.url, 404, "missing", {}, body)]
                    with self.assertRaises(ModelDownloadError):
                        download(item, BytesIO(), lambda n: None, 5)
                fetch.assert_called_once()
                request = fetch.call_args.args[0]
                self.assertEqual(request.full_url, item.url)
                self.assertEqual(request.get_header("Accept"), accept)

    def test_release_redirect_is_restricted_by_source(self):
        host = "release-assets.githubusercontent.com"
        url = f"https://{host}/example"

        def redirect(item, destination):
            return ModelRedirects(item.redirect_host).redirect_request(
                Request(item.url), None, 302, "", {}, destination
            )

        self.assertEqual(redirect(SIGLIP, url).full_url, url)
        with self.assertRaises(ModelDownloadError):
            redirect(OPENCV["detection"], url)
        for link in (f"http://{host}/", f"https://{host}.example/", f"https://user@{host}/", f"https://{host}:81/"):
            with self.assertRaises(ModelDownloadError):
                redirect(SIGLIP, link)

    def test_only_exact_range_can_resume_with_original_digest(self):
        item = replace(SIGLIP, size=6, sha256=hashlib.sha256(b"abcdef").hexdigest())

        def transfer(second):
            target = BytesIO()
            with patch("backend.services.model_download.build_opener") as factory:
                fetch = factory.return_value.open
                fetch.side_effect = [Interrupted(b"abc"), second]
                download(item, target, lambda n: None, 5)
                self.assertEqual(fetch.call_args.args[0].get_header("Range"), "bytes=3-")
            return target.getvalue()

        self.assertEqual(transfer(Stream(b"def", 206, **{"Content-Range": "bytes 3-5/6"})), b"abcdef")
        for invalid in (
            Stream(b"abcdef"),
            Stream(b"def", 206, **{"Content-Range": "bytes 2-4/6"}),
            Stream(b"xyz", 206, **{"Content-Range": "bytes 3-5/6"}),
        ):
            with self.assertRaises(ModelDownloadError):
                transfer(invalid)
