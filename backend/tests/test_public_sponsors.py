"""Public sponsor pagination/cache checks. No dotenv, live database or providers."""

import asyncio
import base64
import json
import sys
import unittest
from datetime import timedelta
from pathlib import Path
from unittest.mock import patch
from uuid import UUID, uuid4

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


def offline_only(event, args):
    if event == "open" and isinstance(args[0], (str, bytes)):
        value = args[0].decode() if isinstance(args[0], bytes) else args[0]
        if Path(value).name.lower().startswith(".env"):
            raise AssertionError("Dotenv reads are forbidden.")
    if event in {"socket.connect", "socket.getaddrinfo"}:
        address = args[1] if event == "socket.connect" else args
        if not isinstance(address, tuple) or address[0] not in {"127.0.0.1", "::1"}:
            raise AssertionError("External services are forbidden.")
    if event == "sqlite3.connect" and args[0] != ":memory:":
        raise AssertionError("Only in-memory test data is allowed.")


sys.addaudithook(offline_only)

import httpx
from fastapi import FastAPI
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool
from app.core import config

settings_patch = patch.object(
    config,
    "settings",
    return_value=config.Settings.model_construct(
        database_url="sqlite://",
        notification_worker_enabled=False,
        notification_email_enabled=False,
    ),
)
settings_patch.start()

from app.api.router import router
from app.core.database import Base, get_db, utc_now
from app.core.problems import install_problem_handlers
from app.modules.accounts.models import Account
from app.modules.content.models import SponsorAd
from app.modules.media.models import TerminalPhoto


def tearDownModule():
    settings_patch.stop()


class PublicSponsorTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine, expire_on_commit=False)
        self.at = utc_now()
        self.app = FastAPI()
        install_problem_handlers(self.app)

        @self.app.middleware("http")
        async def request_id(request, call_next):
            request.state.request_id = "offline-sponsors"
            return await call_next(request)

        self.app.include_router(router)
        self.app.dependency_overrides[get_db] = lambda: self.db

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def get(self, path, headers=None):
        async def run():
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=self.app), base_url="http://offline"
            ) as client:
                return await client.get("/api/v1" + path, headers=headers)

        return asyncio.run(run())

    def ad(self, index, **changes):
        values = dict(
            id=str(UUID(int=index + 1)),
            title=f"[TEST] Sponsor {index}",
            title_am=f"[TEST] AM {index}",
            title_om=f"[TEST] OM {index}",
            destination_url="https://example.invalid",
            status="published",
            published_at=self.at,
            created_at=self.at,
            updated_at=self.at,
        )
        values.update(changes)
        row = SponsorAd(**values)
        self.db.add(row)
        self.db.commit()
        return row

    def test_all_active_sponsors_are_available_beyond_three_with_stable_ties(self):
        rows = [
            self.ad(index, published_at=None if index % 2 else self.at)
            for index in range(13)
        ]
        self.ad(20, status="draft")
        self.ad(21, starts_at=self.at + timedelta(days=1))
        self.ad(22, ends_at=self.at - timedelta(seconds=1))
        seen = []
        cursor = None
        for _ in range(4):
            response = self.get(
                "/content/sponsor-ads?limit=6" + ("&cursor=" + cursor if cursor else "")
            )
            self.assertEqual(response.status_code, 200)
            page = response.json()
            self.assertLessEqual(len(page["items"]), 6)
            seen.extend(item["id"] for item in page["items"])
            if not page["has_more"]:
                self.assertIsNone(page["next_cursor"])
                break
            cursor = page["next_cursor"]
        self.assertEqual(seen, sorted((row.id for row in rows), reverse=True))
        self.assertEqual(len(set(seen)), 13)

    def test_feed_is_public_and_exposes_only_card_fields(self):
        self.ad(0)
        result = self.get("/content/sponsor-ads")
        self.assertEqual(result.status_code, 200)
        self.assertEqual(
            set(result.json()["items"][0]),
            {"id", "title", "title_am", "title_om", "url", "image"},
        )

    def test_legacy_home_payload_remains_compatible(self):
        for index in range(5):
            self.ad(index)
        page = self.get("/content/home").json()
        self.assertEqual(len(page["ads"]), 3)
        self.assertIn("appearance", page)
        self.assertEqual(len(self.get("/content/sponsor-ads").json()["items"]), 5)

    def test_invalid_limits_and_cursors_return_controlled_problems(self):
        for limit in (0, 13):
            self.assertEqual(
                self.get(f"/content/sponsor-ads?limit={limit}").status_code, 422
            )
        values = [
            "not_base64!",
            base64.urlsafe_b64encode(b"null").decode(),
            base64.urlsafe_b64encode(
                json.dumps(["admin", self.at.isoformat(), str(uuid4())]).encode()
            ).decode(),
            base64.urlsafe_b64encode(
                json.dumps(["public-sponsors-v1", self.at.isoformat(), 5]).encode()
            ).decode(),
        ]
        for cursor in values:
            self.assertEqual(
                self.get("/content/sponsor-ads?cursor=" + cursor).status_code, 400
            )

    def test_sponsor_photos_use_conditional_cache_without_repeated_storage_reads(self):
        account = Account(
            id=str(uuid4()),
            email="owner@travide.invalid",
            display_name="[TEST] Owner",
            password_hash="unused",
        )
        self.db.add(account)
        self.db.flush()
        photo = TerminalPhoto(
            id=str(uuid4()),
            owner_id=account.id,
            storage_key="private-offline-key.jpg",
            size_bytes=200,
        )
        self.db.add(photo)
        self.db.flush()
        ad = self.ad(0, photo_id=photo.id, ends_at=self.at + timedelta(seconds=30))
        with patch(
            "app.modules.content.routes.read_photo", return_value=b"offline-image"
        ) as read:
            first = self.get(f"/content/sponsor-ads/{ad.id}/photo")
            self.assertEqual(first.status_code, 200)
            age = int(first.headers["cache-control"].split("=")[-1])
            self.assertLessEqual(age, 30)
            cached = self.get(
                f"/content/sponsor-ads/{ad.id}/photo",
                {"If-None-Match": first.headers["etag"]},
            )
            self.assertEqual(cached.status_code, 304)
            self.assertEqual(cached.content, b"")
            self.assertEqual(read.call_count, 1)

    def test_unpublished_or_expired_photos_cannot_be_read(self):
        for index, fields in enumerate(
            (
                dict(status="draft"),
                dict(ends_at=self.at - timedelta(seconds=1)),
                dict(starts_at=self.at + timedelta(days=1)),
            )
        ):
            row = self.ad(index, **fields)
            with patch("app.modules.content.routes.read_photo") as read:
                self.assertEqual(
                    self.get(f"/content/sponsor-ads/{row.id}/photo").status_code, 404
                )
                read.assert_not_called()


if __name__ == "__main__":
    unittest.main(verbosity=2)
