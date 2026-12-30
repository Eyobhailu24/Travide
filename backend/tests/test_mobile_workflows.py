"""Mobile API workflows with labelled synthetic data, SQLite and no providers."""

import asyncio
import sys
import unittest
from datetime import timedelta
from io import BytesIO
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


def offline_only(event, args):
    if event == "open" and isinstance(args[0], (str, bytes)):
        filename = args[0].decode() if isinstance(args[0], bytes) else args[0]
        if Path(filename).name.lower().startswith(".env"):
            raise AssertionError("Dotenv access is forbidden.")
    if event in {"socket.connect", "socket.getaddrinfo"}:
        address = args[1] if event == "socket.connect" else args
        if not isinstance(address, tuple) or address[0] not in {"127.0.0.1", "::1"}:
            raise AssertionError("External network access is forbidden.")
    if event == "sqlite3.connect" and args[0] != ":memory:":
        raise AssertionError("Only an isolated memory database is allowed.")


sys.addaudithook(offline_only)

import httpx
from fastapi import FastAPI
from PIL import Image
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from app.core import config

synthetic = config.Settings.model_construct(
    database_url="sqlite://",
    notification_email_enabled=False,
    notification_worker_enabled=False,
    push_delivery_enabled=False,
)
settings_patch = patch.object(config, "settings", return_value=synthetic)
settings_patch.start()

from app.api.router import router
from app.core.database import Base, get_db, utc_now
from app.core.problems import install_problem_handlers
from app.modules.access.models import AccountRole, Permission, Role, RolePermission
from app.modules.access.service import ROLE_PERMISSIONS
from app.modules.accounts.models import Account
from app.modules.accounts.profile_models import AccountProfile
from app.modules.accounts.services import onboarding
from app.modules.accounts.services.sessions import issue_session, passwords
from app.modules.boarding_locations.models import (
    BoardingLocation,
    RevisionBoardingPoint,
)
from app.modules.journey_search import repository as journeys
from app.modules.media.services import photos
from app.modules.notifications.models import NotificationEvent, NotificationRecipient
from app.modules.notifications.services import dispatch
from app.modules.subscriptions.models import Subscription


def tearDownModule():
    settings_patch.stop()


class MobileWorkflowTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.password_hash = passwords.hash("OfflinePassword2026")

    def setUp(self):
        self.user_count = 0
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )

        @event.listens_for(self.engine, "connect")
        def foreign_keys(connection, _):
            connection.execute("PRAGMA foreign_keys=ON")

        Base.metadata.create_all(self.engine)
        self.sessions = sessionmaker(self.engine, expire_on_commit=False)
        self.db = self.sessions()
        for code in set().union(*ROLE_PERMISSIONS.values()):
            self.db.add(Permission(code=code))
        for code in ROLE_PERMISSIONS:
            self.db.add(Role(code=code, label=code))
        self.db.flush()
        for role, permissions in ROLE_PERMISSIONS.items():
            self.db.add_all(
                RolePermission(role_code=role, permission_code=code)
                for code in permissions
            )
        self.db.commit()
        self.app = FastAPI()
        self.app.state.google_routes = None
        install_problem_handlers(self.app)

        @self.app.middleware("http")
        async def request_id(request, call_next):
            request.state.request_id = "offline-mobile"
            return await call_next(request)

        def db_override():
            with self.sessions() as db:
                yield db

        self.app.dependency_overrides[get_db] = db_override
        self.app.include_router(router)
        self.patches = [
            patch.object(journeys, "SessionLocal", self.sessions),
            patch.object(dispatch, "SessionLocal", self.sessions),
            patch.object(photos, "save_photo", return_value=None),
        ]
        for item in self.patches:
            item.start()
        self.passenger, self.passenger_token = self.user("passenger")
        self.guider, self.guider_token = self.user("guider")
        self.reviewer, self.reviewer_token = self.user("admin")

    def tearDown(self):
        for item in reversed(self.patches):
            item.stop()
        self.db.close()
        self.engine.dispose()

    def user(self, role="passenger", state="trial"):
        self.user_count += 1
        account = Account(
            id=str(uuid4()),
            email=f"{uuid4()}@travide.invalid",
            display_name=f"[TEST] {role}",
            password_hash=self.password_hash,
        )
        self.db.add(account)
        self.db.flush()
        now = utc_now()
        self.db.add(
            AccountProfile(
                account_id=account.id,
                phone=f"+120255501{self.user_count:02d}",
                email_verified_at=now,
                phone_verified_at=now,
                trial_started_at=now - timedelta(days=9 if state == "expired" else 1),
            )
        )
        self.db.add(AccountRole(account_id=account.id, role_code=role))
        if state == "paid":
            self.db.add(
                Subscription(
                    id=str(uuid4()),
                    account_id=account.id,
                    provider="chapa",
                    external_id=uuid4().hex,
                    status="active",
                    valid_until=now + timedelta(days=30),
                )
            )
        return account, issue_session(self.db, account.id)

    def api(self, method, path, body=None, token=None, content=None):
        async def run():
            headers = {"Authorization": f"Bearer {token}"} if token else {}
            if content is not None:
                headers["Content-Type"] = "image/jpeg"
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=self.app), base_url="http://offline"
            ) as client:
                return await client.request(
                    method,
                    "/api/v1" + path,
                    json=body,
                    content=content,
                    headers=headers,
                )

        return asyncio.run(run())

    def result(self, response, status=200):
        self.assertEqual(
            response.status_code,
            status,
            response.json().get("code")
            if response.status_code >= 400
            else "Unexpected status",
        )
        return response.json() if response.status_code != 204 else None

    def photo(self, token=None, size=300):
        output = BytesIO()
        Image.new("RGB", (size, size), "white").save(output, format="JPEG")
        return self.result(
            self.api(
                "POST",
                "/terminal-photos",
                token=token or self.guider_token,
                content=output.getvalue(),
            ),
            201,
        )["id"]

    def draft(
        self, mode="minibus", start="[TEST] Tulu Dimtu", end="[TEST] Lebu", offset=0
    ):
        points = [
            dict(latitude=8.88 + offset, longitude=38.80, kind="terminal", name=start),
            dict(
                latitude=8.91 + offset,
                longitude=38.77,
                kind="roadside" if mode == "minibus" else "designated_stop",
                name="[TEST] Haile Garment",
                landmark="[TEST] landmark",
                road_side="left" if mode == "minibus" else None,
            ),
            dict(latitude=8.94 + offset, longitude=38.73, kind="terminal", name=end),
        ]
        return dict(
            transport_mode=mode,
            terminal_name=start,
            destination_name=end,
            subcity="[TEST] Akaki",
            points=points,
            fare_min_minor=4000,
            fare_max_minor=4500,
            segment_fares=[dict(boarding_index=1, exit_index=2, fare_min_minor=2000)],
            service_windows=[
                dict(
                    days=["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
                    opens="06:00",
                    closes="22:00",
                )
            ],
            photo_id=self.photo(),
            notes="[TEST] Synthetic workflow fixture; not verified transport data.",
        )

    def approve(self, draft=None):
        created = self.result(
            self.api("POST", "/routes", draft or self.draft(), self.guider_token), 201
        )
        submitted = self.result(
            self.api(
                "POST",
                f"/route-revisions/{created['id']}/submit",
                {"version": created["version"]},
                self.guider_token,
            )
        )
        return self.result(
            self.api(
                "POST",
                f"/admin/route-revisions/{created['id']}/approve",
                {"version": submitted["version"]},
                self.reviewer_token,
            )
        )

    def locations(self, revision):
        with self.sessions() as db:
            rows = db.execute(
                select(RevisionBoardingPoint.point_index, BoardingLocation.id)
                .join(BoardingLocation)
                .where(RevisionBoardingPoint.revision_id == revision["id"])
                .order_by(RevisionBoardingPoint.point_index)
            ).all()
            return {index: value for index, value in rows}

    def test_signup_starts_trial_and_unverified_contacts_stay_gated(self):
        response = self.result(
            self.api(
                "POST",
                "/accounts",
                dict(
                    display_name="[TEST] New passenger",
                    email="signup@travide.invalid",
                    phone="+12025550198",
                    password="OfflinePassword2026",
                    locale="om",
                ),
            ),
            201,
        )
        token = response["access_token"]
        profile = self.result(self.api("GET", "/accounts/me", token=token))
        self.assertIsNotNone(profile["trial_started_at"])
        self.assertEqual(profile["locale"], "om")
        self.assertEqual(
            self.result(self.api("GET", "/billing/access", token=token))["state"],
            "verification_required",
        )
        self.result(self.api("GET", "/routes", token=token), 403)

    def test_contact_codes_verify_both_channels_without_restarting_trial(self):
        created = self.result(
            self.api(
                "POST",
                "/accounts",
                dict(
                    display_name="[TEST] Verify",
                    email="verify@travide.invalid",
                    phone="+12025550198",
                    password="OfflinePassword2026",
                ),
            ),
            201,
        )
        token = created["access_token"]
        with self.sessions.begin() as db:
            profile = db.get(AccountProfile, created["account"]["id"])
            profile.trial_started_at = utc_now() - timedelta(days=2)
        codes = {}
        with (
            patch.object(onboarding, "phone_delivery_configured", return_value=False),
            patch.object(
                onboarding,
                "email_code",
                side_effect=lambda _to, code, _locale: codes.update(email=code),
            ),
            patch.object(
                onboarding,
                "local_code",
                side_effect=lambda channel, _to, code: codes.update({channel: code}),
            ),
        ):
            for channel in ("email", "phone"):
                self.result(
                    self.api(
                        "POST",
                        "/accounts/me/contact-codes",
                        {"channel": channel},
                        token,
                    ),
                    204,
                )
                self.result(
                    self.api(
                        "POST",
                        "/accounts/me/verify-contact",
                        {"channel": channel, "code": "bad"},
                        token,
                    ),
                    422,
                )
                self.result(
                    self.api(
                        "POST",
                        "/accounts/me/verify-contact",
                        {"channel": channel, "code": codes[channel]},
                        token,
                    )
                )
        current = self.result(self.api("GET", "/billing/access", token=token))
        self.assertEqual(current["state"], "trial")
        self.result(self.api("GET", "/routes", token=token))
        identity = self.result(self.api("GET", "/auth/me", token=token))
        self.assertIn("routes.read", identity["permissions"])
        with self.sessions() as db:
            ready_events = list(
                db.scalars(
                    select(NotificationEvent).where(
                        NotificationEvent.dedupe_key
                        == f"account.verified:{created['account']['id']}"
                    )
                )
            )
            self.assertEqual(len(ready_events), 1)
        from datetime import datetime

        self.assertLess(
            datetime.fromisoformat(current["until"]), utc_now() + timedelta(days=6)
        )

    def test_trial_expired_and_paid_accounts_have_distinct_gates(self):
        for state, expected, allowed in (
            ("trial", "trial", True),
            ("expired", "subscription_required", False),
            ("paid", "active", True),
        ):
            _, token = self.user(state=state)
            result = self.result(self.api("GET", "/billing/access", token=token))
            self.assertEqual(
                (result["state"], result["search_allowed"]), (expected, allowed)
            )
            self.result(
                self.api("GET", "/routes", token=token), 200 if allowed else 403
            )

    def test_password_reset_codes_are_single_use_and_revoke_sessions(self):
        codes = {}
        with patch.object(
            onboarding,
            "email_code",
            side_effect=lambda _to, code, _locale: codes.update(reset=code),
        ):
            self.result(
                self.api(
                    "POST",
                    "/accounts/password-reset-codes",
                    {"email": self.passenger.email},
                ),
                204,
            )
        wrong = "000000" if codes["reset"] != "000000" else "111111"
        self.result(
            self.api(
                "POST",
                "/accounts/password-reset",
                {
                    "email": self.passenger.email,
                    "code": wrong,
                    "password": "NewPassword2026",
                },
            ),
            422,
        )
        self.result(
            self.api(
                "POST",
                "/accounts/password-reset",
                {
                    "email": self.passenger.email,
                    "code": codes["reset"],
                    "password": "NewPassword2026",
                },
            ),
            204,
        )
        self.result(self.api("GET", "/auth/me", token=self.passenger_token), 401)
        self.result(
            self.api(
                "POST",
                "/accounts/password-reset",
                {
                    "email": self.passenger.email,
                    "code": codes["reset"],
                    "password": "AnotherPassword2026",
                },
            ),
            422,
        )

    def test_legacy_verification_does_not_grant_a_new_trial(self):
        with self.sessions.begin() as db:
            db.get(AccountProfile, self.passenger.id).created_at = (
                utc_now() - timedelta(days=9)
            )
            db.get(AccountProfile, self.passenger.id).trial_started_at = None
        codes = {}
        with patch.object(
            onboarding,
            "email_code",
            side_effect=lambda _to, code, _locale: codes.update(email=code),
        ):
            self.result(
                self.api(
                    "POST",
                    "/accounts/me/contact-codes",
                    {"channel": "email"},
                    self.passenger_token,
                ),
                204,
            )
        self.result(
            self.api(
                "POST",
                "/accounts/me/verify-contact",
                {"channel": "email", "code": codes["email"]},
                self.passenger_token,
            )
        )
        self.assertEqual(
            self.result(self.api("GET", "/billing/access", token=self.passenger_token))[
                "state"
            ],
            "subscription_required",
        )

    def test_legacy_password_can_be_changed_and_sessions_revoked(self):
        with self.sessions.begin() as db:
            db.get(Account, self.passenger.id).password_hash = passwords.hash(
                "11111111"
            )
        self.result(
            self.api(
                "POST",
                "/accounts/me/password",
                {"current_password": "11111111", "password": "NewPassword2026"},
                self.passenger_token,
            ),
            204,
        )
        self.result(self.api("GET", "/auth/me", token=self.passenger_token), 401)
        self.result(
            self.api(
                "POST",
                "/auth/login",
                {"email": self.passenger.email, "password": "NewPassword2026"},
            )
        )

    def test_photo_validation_and_ownership(self):
        photo = self.photo()
        self.result(
            self.api(
                "POST",
                "/terminal-photos",
                token=self.guider_token,
                content=b"not an image",
            ),
            422,
        )
        self.result(
            self.api(
                "POST",
                "/terminal-photos",
                token=self.guider_token,
                content=b"x" * 3_000_001,
            ),
            413,
        )
        self.result(
            self.api(
                "POST",
                "/terminal-photos",
                token=self.passenger_token,
                content=b"not an image",
            ),
            403,
        )
        _, other = self.user("guider")
        draft = self.draft()
        draft["photo_id"] = photo
        self.result(self.api("POST", "/routes", draft, other), 422)

    def test_guider_draft_edit_submit_and_permissions(self):
        draft = self.draft()
        self.result(self.api("POST", "/routes", draft, self.passenger_token), 403)
        created = self.result(
            self.api("POST", "/routes", draft, self.guider_token), 201
        )
        edited = self.result(
            self.api(
                "PATCH",
                f"/route-revisions/{created['id']}",
                {"version": created["version"], "notes": "[TEST] Updated"},
                self.guider_token,
            )
        )
        self.result(
            self.api(
                "PATCH",
                f"/route-revisions/{created['id']}",
                {"version": created["version"], "notes": "stale"},
                self.guider_token,
            ),
            409,
        )
        submitted = self.result(
            self.api(
                "POST",
                f"/route-revisions/{created['id']}/submit",
                {"version": edited["version"]},
                self.guider_token,
            )
        )
        self.assertEqual(submitted["status"], "pending")
        self.assertEqual(
            self.result(self.api("GET", "/routes", token=self.passenger_token))[
                "items"
            ],
            [],
        )
        self.result(
            self.api(
                "PATCH",
                f"/route-revisions/{created['id']}",
                {"version": submitted["version"], "notes": "late"},
                self.guider_token,
            ),
            409,
        )

    def test_guider_request_changes_resubmit_publish_and_old_baseline(self):
        published = self.approve()
        draft = self.draft()
        draft["notes"] = "[TEST] Proposed fare change"
        created = self.result(
            self.api(
                "POST",
                f"/routes/{published['route_id']}/revisions",
                draft,
                self.guider_token,
            ),
            201,
        )
        submitted = self.result(
            self.api(
                "POST",
                f"/route-revisions/{created['id']}/submit",
                {"version": created["version"]},
                self.guider_token,
            )
        )
        changes = self.result(
            self.api(
                "POST",
                f"/admin/route-revisions/{created['id']}/request-changes",
                {"version": submitted["version"], "note": "[TEST] Check terminal"},
                self.reviewer_token,
            )
        )
        visible = self.result(
            self.api(
                "GET", f"/routes/{published['route_id']}", token=self.passenger_token
            )
        )
        self.assertEqual(visible["id"], published["id"])
        again = self.result(
            self.api(
                "POST",
                f"/route-revisions/{created['id']}/submit",
                {"version": changes["version"]},
                self.guider_token,
            )
        )
        self.assertEqual(again["status"], "pending")

    def test_direct_taxi_and_segment_fares(self):
        revision = self.approve()
        places = self.locations(revision)
        for start, expected in ((0, 4000), (1, 2000)):
            result = self.result(
                self.api(
                    "POST",
                    "/journeys/search",
                    {
                        "origin": {"location_id": places[start]},
                        "destination": {"location_id": places[2]},
                    },
                    self.passenger_token,
                )
            )
            self.assertTrue(result["items"])
            ride = result["items"][0]["legs"][0]
            self.assertEqual(
                (ride["transport_mode"], ride["fare"]["min_minor"]),
                ("minibus", expected),
            )
            self.assertEqual(result["items"][0]["transfers"], 0)

    def test_bus_rejects_roadside_and_uses_designated_stops(self):
        bad = self.draft()
        bad["transport_mode"] = "bus"
        self.result(self.api("POST", "/routes", bad, self.guider_token), 422)
        revision = self.approve(self.draft("bus"))
        places = self.locations(revision)
        result = self.result(
            self.api(
                "POST",
                "/journeys/search",
                {
                    "origin": {"location_id": places[1]},
                    "destination": {"location_id": places[2]},
                },
                self.passenger_token,
            )
        )
        self.assertEqual(
            result["items"][0]["legs"][0]["board"]["kind"], "designated_stop"
        )

    def test_multiple_rides_transfer_at_shared_terminal(self):
        first = self.approve()
        first_places = self.locations(first)
        draft = self.draft("bus", start="[TEST] Lebu", end="[TEST] Piassa", offset=0.10)
        draft["points"][0] = dict(
            latitude=8.94,
            longitude=38.73,
            kind="terminal",
            name="[TEST] Lebu",
            boarding_location_id=first_places[2],
        )
        second = self.approve(draft)
        second_places = self.locations(second)
        result = self.result(
            self.api(
                "POST",
                "/journeys/search",
                {
                    "origin": {"location_id": first_places[0]},
                    "destination": {"location_id": second_places[2]},
                },
                self.passenger_token,
            )
        )
        self.assertEqual(result["items"][0]["transfers"], 1)
        self.assertEqual(
            len([leg for leg in result["items"][0]["legs"] if leg["kind"] == "ride"]), 2
        )
        self.assertEqual(result["items"][0]["total_fare"]["min_minor"], 8000)

    def test_two_transfers_and_the_transfer_limit(self):
        first = self.approve()
        first_places = self.locations(first)
        second_draft = self.draft(
            "bus", start="[TEST] Lebu", end="[TEST] Mexico", offset=0.10
        )
        second_draft["points"][0] = dict(
            latitude=8.94,
            longitude=38.73,
            kind="terminal",
            name="[TEST] Lebu",
            boarding_location_id=first_places[2],
        )
        second = self.approve(second_draft)
        second_places = self.locations(second)
        third_draft = self.draft(
            "bus", start="[TEST] Mexico", end="[TEST] Piassa", offset=0.20
        )
        third_draft["points"][0] = dict(
            latitude=9.04,
            longitude=38.73,
            kind="terminal",
            name="[TEST] Mexico",
            boarding_location_id=second_places[2],
        )
        third = self.approve(third_draft)
        third_places = self.locations(third)
        body = {
            "origin": {"location_id": first_places[0]},
            "destination": {"location_id": third_places[2]},
        }
        result = self.result(
            self.api("POST", "/journeys/search", body, self.passenger_token)
        )
        self.assertEqual(result["items"][0]["transfers"], 2)
        self.assertEqual(result["items"][0]["total_fare"]["min_minor"], 12000)
        limited = self.result(
            self.api(
                "POST",
                "/journeys/search",
                body | {"max_transfers": 1},
                self.passenger_token,
            )
        )
        self.assertEqual(limited["reason"], "no_verified_connection")

    def test_journey_empty_results_and_invalid_locations(self):
        revision = self.approve()
        place = self.locations(revision)[0]
        result = self.result(
            self.api(
                "POST",
                "/journeys/search",
                {
                    "origin": {"location_id": place},
                    "destination": {"location_id": place},
                },
                self.passenger_token,
            )
        )
        self.assertEqual(result["reason"], "same_location")
        result = self.result(
            self.api(
                "POST",
                "/journeys/search",
                {
                    "origin": {"coordinates": {"latitude": 0, "longitude": 0}},
                    "destination": {"location_id": place},
                },
                self.passenger_token,
            )
        )
        self.assertEqual(result["reason"], "no_boarding_near_origin")
        self.result(
            self.api(
                "POST",
                "/journeys/search",
                {
                    "origin": {"location_id": str(uuid4())},
                    "destination": {"location_id": place},
                },
                self.passenger_token,
            ),
            404,
        )

    def test_reviews_edit_withdraw_and_reports_enforce_ownership(self):
        route = self.approve()
        _, other = self.user()
        created = self.result(
            self.api(
                "POST",
                "/reviews",
                {
                    "target_kind": "route",
                    "target_id": route["route_id"],
                    "rating": 4,
                    "note": "[TEST] Test review",
                },
                self.passenger_token,
            ),
            201,
        )
        self.result(
            self.api(
                "PATCH",
                f"/reviews/{created['id']}",
                {"rating": 5, "note": "[TEST] Update"},
                other,
            ),
            404,
        )
        self.result(
            self.api(
                "PATCH",
                f"/reviews/{created['id']}",
                {"rating": 5, "note": "[TEST] Update"},
                self.passenger_token,
            )
        )
        self.result(
            self.api(
                "POST",
                "/reports",
                {
                    "target_kind": "route",
                    "target_id": route["route_id"],
                    "reason": "[TEST] Check fare",
                },
                self.passenger_token,
            ),
            201,
        )
        self.result(
            self.api("DELETE", f"/reviews/{created['id']}", token=self.passenger_token),
            204,
        )
        self.assertEqual(
            self.result(
                self.api(
                    "GET",
                    f"/reviews?target_kind=route&target_id={route['route_id']}",
                    token=self.passenger_token,
                )
            )["items"],
            [],
        )

    def test_approved_route_creates_one_update_for_each_passenger(self):
        _, second = self.user()
        self.approve()
        dispatch.publish_due()
        dispatch.publish_due()
        one = self.result(self.api("GET", "/notifications", token=self.passenger_token))
        two = self.result(self.api("GET", "/notifications", token=second))
        self.assertEqual(len(one["items"]), 1)
        self.assertEqual(len(two["items"]), 1)
        event_id = one["items"][0]["id"]
        self.result(
            self.api(
                "POST", f"/notifications/{event_id}/read", token=self.passenger_token
            ),
            204,
        )
        self.assertEqual(
            self.result(self.api("GET", "/notifications", token=self.passenger_token))[
                "unread_count"
            ],
            0,
        )
        self.result(
            self.api(
                "POST", f"/notifications/{event_id}/unread", token=self.passenger_token
            ),
            204,
        )
        self.result(
            self.api(
                "DELETE", f"/notifications/{event_id}", token=self.passenger_token
            ),
            204,
        )
        self.assertEqual(
            self.result(self.api("GET", "/notifications", token=self.passenger_token))[
                "items"
            ],
            [],
        )
        self.assertEqual(
            self.result(self.api("GET", "/notifications", token=second))[
                "unread_count"
            ],
            1,
        )

    def test_notification_preferences_and_ownership(self):
        body = dict(
            routes=False,
            announcements=False,
            account=True,
            email_routes=False,
            email_announcements=False,
            email_account=True,
        )
        result = self.result(
            self.api("PUT", "/notifications/preferences", body, self.passenger_token)
        )
        self.assertFalse(result["routes"])
        event_id = str(uuid4())
        with self.sessions.begin() as db:
            db.add(
                NotificationEvent(
                    id=event_id,
                    dedupe_key="test-private",
                    title="[TEST] Private",
                    title_am="[TEST] Private",
                    body="[TEST] Private",
                    body_am="[TEST] Private",
                    status="published",
                    category="account",
                    target_kind="account",
                    audience_account_id=self.guider.id,
                )
            )
            db.flush()
            db.add(NotificationRecipient(event_id=event_id, account_id=self.guider.id))
        self.result(
            self.api("GET", f"/notifications/{event_id}", token=self.passenger_token),
            404,
        )

    def test_standalone_terminal_capture_and_approval(self):
        draft = dict(
            name="[TEST] Standalone terminal",
            latitude=9.03,
            longitude=38.75,
            landmark="[TEST] entrance",
            subcity="[TEST] Arada",
            photo_id=self.photo(),
        )
        created = self.result(
            self.api("POST", "/terminals", draft, self.guider_token), 201
        )
        submitted = self.result(
            self.api(
                "POST",
                f"/terminal-revisions/{created['id']}/submit",
                {"version": created["version"]},
                self.guider_token,
            )
        )
        self.result(
            self.api(
                "POST",
                f"/admin/terminal-revisions/{created['id']}/approve",
                {"version": submitted["version"]},
                self.reviewer_token,
            )
        )
        places = self.result(
            self.api(
                "GET", "/boarding-locations?q=Standalone", token=self.passenger_token
            )
        )
        self.assertEqual(places["items"][0]["name"], draft["name"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
