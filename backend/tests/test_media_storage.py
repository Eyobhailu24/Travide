"""Offline media error checks. All SDK calls are mocked; no dotenv or network."""

import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


def offline_only(event, args):
    if event == "open" and isinstance(args[0], (str, bytes)):
        name = args[0].decode() if isinstance(args[0], bytes) else args[0]
        if Path(name).name.startswith(".env"):
            raise AssertionError("Env-file access is forbidden.")
    if event in {"socket.connect", "socket.getaddrinfo", "sqlite3.connect"}:
        raise AssertionError(
            "External services and database connections are forbidden."
        )


sys.addaudithook(offline_only)

from app.core.problems import Problem
from app.integrations.r2 import storage
from botocore.exceptions import ClientError, EndpointConnectionError


class MediaStorageTests(unittest.TestCase):
    def setUp(self):
        self.client = Mock()
        self.settings = patch.object(
            storage,
            "settings",
            return_value=SimpleNamespace(r2_bucket="offline-bucket"),
        )
        self.sdk = patch.object(storage, "r2_client", return_value=self.client)
        self.settings.start()
        self.sdk.start()

    def tearDown(self):
        self.sdk.stop()
        self.settings.stop()

    def test_upload_uses_the_bucket_root_and_jpeg_content_type(self):
        storage.save_photo("offline-photo.jpg", b"synthetic-image")
        self.client.put_object.assert_called_once_with(
            Bucket="offline-bucket",
            Key="offline-photo.jpg",
            Body=b"synthetic-image",
            ContentType="image/jpeg",
        )

    def test_storage_rejections_are_safe_and_actionable(self):
        cases = {
            "AccessDenied": "storage_access_denied",
            "NoSuchBucket": "storage_bucket_missing",
            "InvalidAccessKeyId": "storage_authentication_failed",
            "SignatureDoesNotMatch": "storage_authentication_failed",
            "InvalidRequest": "storage_request_rejected",
        }
        for code, category in cases.items():
            with self.subTest(code=code):
                self.client.put_object.side_effect = ClientError(
                    {"Error": {"Code": code, "Message": "private-provider-value"}},
                    "PutObject",
                )
                with self.assertRaises(Problem) as caught:
                    storage.save_photo("offline-photo.jpg", b"synthetic-image")
                self.assertEqual(caught.exception.status, 503)
                self.assertEqual(caught.exception.code, category)
                self.assertNotIn("private-provider-value", caught.exception.detail)

    def test_unreachable_endpoint_does_not_echo_the_endpoint(self):
        self.client.put_object.side_effect = EndpointConnectionError(
            endpoint_url="https://private-test-endpoint.invalid"
        )
        with self.assertRaises(Problem) as caught:
            storage.save_photo("offline-photo.jpg", b"synthetic-image")
        self.assertEqual(caught.exception.code, "storage_unavailable")
        self.assertNotIn("private-test-endpoint", caught.exception.detail)

    def test_missing_photo_is_distinct_from_a_missing_bucket(self):
        for code, status in (("NoSuchKey", 404), ("NoSuchBucket", 503)):
            self.client.get_object.side_effect = ClientError(
                {"Error": {"Code": code, "Message": "private-provider-value"}},
                "GetObject",
            )
            with self.assertRaises(Problem) as caught:
                storage.read_photo("offline-photo.jpg")
            self.assertEqual(caught.exception.status, status)


if __name__ == "__main__":
    unittest.main(verbosity=2)
