"""Offline billing checks with synthetic settings, in-memory SQLite and fake Chapa.

Run: python -I -B tests/test_billing.py. No dotenv or network access is allowed.
"""

import asyncio
import sys
import unittest
from calendar import monthrange
from datetime import timedelta
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


def offline_only(event, args):
    if event == "open" and isinstance(args[0], (str, bytes)):
        filename = args[0].decode() if isinstance(args[0], bytes) else args[0]
        if Path(filename).name.startswith(".env"):
            raise AssertionError("Env files are forbidden in offline billing checks.")
    if event in {"socket.connect", "socket.getaddrinfo"}:
        address = args[1] if event == "socket.connect" else args
        if not isinstance(address, tuple) or address[0] not in {"127.0.0.1", "::1"}:
            raise AssertionError(
                "External services are forbidden in offline billing checks."
            )
    if event == "sqlite3.connect" and args[0] != ":memory:":
        raise AssertionError("Only isolated in-memory databases are allowed.")


sys.addaudithook(offline_only)

import httpx
from alembic import command
from alembic.config import Config
from app.core import config
from fastapi import FastAPI
from sqlalchemy import create_engine, func, select, text
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

fake = config.Settings.model_construct(
    database_url="sqlite://",
    chapa_secret_key="offline-test-value",
    notification_email_enabled=False,
    public_api_origin="https://api.example.com",
    website_origin="https://www.example.com",
)
settings_patch = patch.object(config, "settings", return_value=fake)
settings_patch.start()

from app.api.dependencies import get_actor
from app.core import database
from app.core.database import Base, get_db, utc_now
from app.core.problems import Problem, install_problem_handlers
from app.integrations.payment_providers import chapa
from app.integrations.payment_providers.chapa_errors import initialization_problem
from app.integrations.payment_providers.chapa_payloads import (
    chapa_phone,
    checkout_payload,
)
from app.modules.accounts.models import Account
from app.modules.accounts.profile_models import AccountProfile
from app.modules.accounts.services.onboarding import comparable_time
from app.modules.admin_tables.repository import SPECS, read_table
from app.modules.admin_tables.schemas import TableQuery
from app.modules.media import models as media_models  # noqa: F401 - register photo foreign keys
from app.modules.notifications.models import NotificationEvent
from app.modules.subscriptions import checkout_routes, plan_routes
from app.modules.subscriptions.models import Plan, Subscription
from app.modules.subscriptions.repository import plan_page
from app.modules.subscriptions.schemas import CheckoutInput, PlanInput, PlanUpdate
from app.modules.subscriptions.service import access_state, plan_for
from app.modules.subscriptions.services import checkouts, plans


def tearDownModule():
    settings_patch.stop()


class BillingTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine, expire_on_commit=False)
        buyer = Account(
            id=str(uuid4()),
            email="buyer@example.invalid",
            display_name="Offline buyer",
            password_hash="unused",
            active=True,
        )
        admin = Account(
            id=str(uuid4()),
            email="admin@example.invalid",
            display_name="Offline admin",
            password_hash="unused",
            active=True,
        )
        self.db.add_all([buyer, admin])
        self.db.flush()
        self.profile = AccountProfile(
            account_id=buyer.id,
            phone="+12025550100",
            email_verified_at=utc_now(),
            phone_verified_at=utc_now(),
            trial_started_at=utc_now() - timedelta(days=1),
        )
        self.db.add(self.profile)
        self.plan = Plan(
            id="monthly",
            name="Monthly pass",
            default_minor=10000,
            status="published",
            is_default=True,
        )
        self.db.add(self.plan)
        self.db.commit()
        self.buyer = SimpleNamespace(account=buyer, permissions={"routes.read"})
        self.admin = SimpleNamespace(
            account=admin,
            permissions={"staff.enter", "billing.manage", "records.delete"},
        )
        self.real_initialize = chapa.initialize
        self.initialize = patch.object(
            chapa, "initialize", return_value="https://checkout.chapa.co/offline"
        )
        self.gateway = self.initialize.start()

    def tearDown(self):
        self.initialize.stop()
        self.db.close()
        self.engine.dispose()

    def begin(self, key=None, actor=None):
        return checkouts.begin_checkout(
            self.db,
            actor or self.buyer,
            CheckoutInput(
                plan_id=self.plan.id,
                plan_version=self.plan.version,
                idempotency_key=key or uuid4(),
            ),
        )

    def receipt(self, reference, **overrides):
        data = {
            "tx_ref": reference,
            "currency": "ETB",
            "amount": "100.00",
            "status": "success",
        }
        data.update(overrides)
        return {"status": "success", "data": data}

    def verify(self, reference, **overrides):
        with patch.object(
            chapa, "chapa_request", return_value=self.receipt(reference, **overrides)
        ):
            return checkouts.verify_chapa(self.db, reference, self.buyer.account.id)

    def test_create_publish_default_delete_and_optimistic_edit(self):
        row = plans.create_plan(
            self.db, self.admin, PlanInput(name="City pass", default_minor=12000)
        )
        self.assertEqual(row.status, "draft")
        self.assertEqual(
            plan_page(self.db, page=1, page_size=25, sort="name", public=True)["total"],
            1,
        )
        plans.transition_plan(self.db, self.admin, row.id, row.version, "publish")
        plans.transition_plan(self.db, self.admin, row.id, row.version, "default")
        self.assertEqual(plan_for(self.db).id, row.id)
        self.assertFalse(self.plan.is_default)
        with self.assertRaises(Problem):
            plans.delete_plan(self.db, self.admin, row.id, row.version)
        unused = plans.create_plan(
            self.db, self.admin, PlanInput(name="Unused plan", default_minor=10000)
        )
        plans.delete_plan(self.db, self.admin, unused.id, unused.version)
        self.assertIsNone(self.db.get(Plan, unused.id))
        old_version = row.version
        plans.edit_plan(
            self.db,
            self.admin,
            row.id,
            PlanUpdate(name="New city pass", default_minor=15000, version=old_version),
        )
        with self.assertRaises(Problem):
            plans.edit_plan(
                self.db,
                self.admin,
                row.id,
                PlanUpdate(name="Stale edit", default_minor=100, version=old_version),
            )
        result = plan_page(
            self.db,
            page=99,
            page_size=1,
            sort="-default_minor",
            q="city",
            status="published",
        )
        self.assertEqual(
            (result["total"], result["page"], result["items"][0]["default_minor"]),
            (1, 1, 15000),
        )

    def test_same_request_key_reuses_one_checkout_and_rejects_duplicate_intent(self):
        key = uuid4()
        first = self.begin(key)
        second = self.begin(key)
        self.assertEqual(first["reference"], second["reference"])
        self.gateway.assert_called_once()
        self.assertEqual(
            self.db.scalar(select(func.count()).select_from(Subscription)), 1
        )
        with self.assertRaises(Problem) as caught:
            self.begin()
        self.assertEqual(caught.exception.code, "checkout_pending")

    def test_changed_quote_and_disabled_plan_never_initialize_checkout(self):
        body = CheckoutInput(
            plan_id=self.plan.id,
            plan_version=self.plan.version,
            idempotency_key=uuid4(),
        )
        self.plan.version += 1
        self.db.commit()
        with self.assertRaises(Problem) as caught:
            checkouts.begin_checkout(self.db, self.buyer, body)
        self.assertEqual(caught.exception.code, "plan_changed")
        self.plan.chapa_enabled = False
        self.db.commit()
        with self.assertRaises(Problem):
            self.begin()
        self.gateway.assert_not_called()

    def test_unverified_and_already_paid_accounts_cannot_start_checkout(self):
        self.profile.email_verified_at = None
        self.db.commit()
        with self.assertRaises(Problem):
            self.begin()
        self.profile.email_verified_at = utc_now()
        self.db.commit()
        self.db.add(
            Subscription(
                id=str(uuid4()),
                account_id=self.buyer.account.id,
                provider="ios",
                external_id="offline-store-purchase",
                status="active",
                valid_until=utc_now() + timedelta(days=20),
            )
        )
        self.db.commit()
        with self.assertRaises(Problem):
            self.begin()
        self.gateway.assert_not_called()

    def test_receipt_mismatches_never_grant_access(self):
        reference = self.begin()["reference"]
        for changes in ({"amount": "1.00"}, {"currency": "USD"}, {"tx_ref": "wrong"}):
            with self.subTest(changes=changes), self.assertRaises(Problem) as caught:
                self.verify(reference, **changes)
            self.assertEqual(caught.exception.code, "payment_mismatch")
        self.assertEqual(access_state(self.db, self.buyer)["state"], "trial")
        self.assertEqual(
            self.db.scalar(select(func.count()).select_from(NotificationEvent)), 0
        )

    def test_price_snapshot_is_immutable_and_paid_month_starts_immediately(self):
        reference = self.begin()["reference"]
        self.plan.default_minor = 25000
        self.plan.version += 1
        self.db.commit()
        now = utc_now()
        with patch.object(checkouts, "utc_now", return_value=now):
            row = self.verify(reference)
        year, month = (
            (now.year + 1, 1) if now.month == 12 else (now.year, now.month + 1)
        )
        expected = now.replace(
            year=year, month=month, day=min(now.day, monthrange(year, month)[1])
        )
        self.assertEqual(comparable_time(row.valid_until), expected)
        self.assertEqual(row.amount_minor, 10000)
        self.assertEqual(access_state(self.db, self.buyer)["state"], "active")
        end = row.valid_until
        self.verify(reference)
        self.assertEqual(comparable_time(row.valid_until), comparable_time(end))
        self.assertEqual(
            self.db.scalar(select(func.count()).select_from(NotificationEvent)), 1
        )

    def test_pending_failed_and_refunded_payments_have_correct_access(self):
        reference = self.begin()["reference"]
        self.assertEqual(self.verify(reference, status="pending").status, "pending")
        self.assertEqual(self.verify(reference, status="failed").status, "failed")
        self.assertEqual(access_state(self.db, self.buyer)["state"], "trial")
        self.verify(reference)
        self.assertEqual(self.verify(reference, status="refunded").status, "refunded")
        self.assertNotEqual(access_state(self.db, self.buyer)["state"], "active")

    def test_account_ownership_is_checked_before_provider_verification(self):
        reference = self.begin()["reference"]
        with patch.object(chapa, "chapa_request") as provider:
            with self.assertRaises(Problem) as caught:
                checkouts.verify_chapa(self.db, reference, self.admin.account.id)
            self.assertEqual(caught.exception.status, 404)
            provider.assert_not_called()

    def test_local_checkout_cancellation_does_not_discard_a_later_verified_payment(
        self,
    ):
        reference = self.begin()["reference"]
        row = checkouts.close_checkout(self.db, self.buyer, reference)
        self.assertEqual(row.status, "cancelled")
        self.assertIsNone(checkouts.current_checkout(self.db, self.buyer))
        self.assertEqual(self.verify(reference).status, "active")
        with self.assertRaises(Problem):
            checkouts.close_checkout(self.db, self.buyer, reference)

    def test_admin_payment_table_does_not_expose_checkout_urls_or_store_tokens(self):
        self.begin()
        row = self.db.scalar(select(Subscription))
        row.status = "active"
        row.valid_until = utc_now() - timedelta(days=1)
        self.db.commit()
        result = read_table(
            self.db,
            "billing",
            SPECS["billing"],
            TableQuery(status="expired", sort="status"),
        )
        item = result["items"][0]
        self.assertEqual(item["status"], "expired")
        self.assertNotIn("checkout_url", item)
        self.assertNotIn("checkout_key", item)
        self.assertEqual(item["account_name"], "Offline buyer")
        self.assertEqual(checkouts.checkout_view(row)["status"], "expired")

    def test_plan_endpoints_enforce_permissions_and_accept_crud(self):
        app = FastAPI()
        install_problem_handlers(app)

        @app.middleware("http")
        async def request_id(request, call_next):
            request.state.request_id = "offline"
            return await call_next(request)

        app.include_router(plan_routes.router)
        app.include_router(checkout_routes.router)
        actor = [self.buyer]
        app.dependency_overrides[get_actor] = lambda: actor[0]
        app.dependency_overrides[get_db] = lambda: self.db

        async def run():
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app),
                base_url="http://offline.test",
                trust_env=False,
            ) as client:
                self.assertEqual(
                    (
                        await client.post(
                            "/billing/admin/plans",
                            json={"name": "Test", "default_minor": 10000},
                        )
                    ).status_code,
                    403,
                )
                actor[0] = self.admin
                response = await client.post(
                    "/billing/admin/plans",
                    json={"name": "Test", "default_minor": 10000},
                )
                self.assertEqual(response.status_code, 201)
                plan = response.json()
                self.assertEqual(
                    (
                        await client.get(f"/billing/admin/plans/{plan['id']}")
                    ).status_code,
                    200,
                )
                self.assertEqual(
                    (
                        await client.get("/billing/admin/plans?sort=unsupported")
                    ).status_code,
                    422,
                )
                self.assertEqual(
                    (
                        await client.delete(
                            f"/billing/admin/plans/{plan['id']}?version={plan['version']}"
                        )
                    ).status_code,
                    204,
                )
                self.assertEqual(
                    (await client.get("/billing/plans")).json()["total"], 1
                )

        asyncio.run(run())

    def test_chapa_payload_includes_name_and_normalizes_ethiopian_phone(self):
        row = SimpleNamespace(amount_minor=10000, external_id="a" * 32)
        local = fake.model_copy(
            update={
                "public_api_origin": "http://192.168.1.10:8000",
                "website_origin": "http://localhost:3000",
            }
        )
        body = checkout_payload(
            row, "offline@example.com", "+251911223344", "Offline Passenger", local
        )
        self.assertEqual(
            (body["first_name"], body["last_name"]), ("Offline", "Passenger")
        )
        self.assertEqual(body["phone_number"], "0911223344")
        self.assertEqual(body["amount"], "100.00")
        self.assertNotIn("callback_url", body)
        self.assertNotIn("return_url", body)
        self.assertEqual(chapa_phone("+251 711 223 344"), "0711223344")
        self.assertEqual(chapa_phone("0911223344"), "0911223344")

    def test_placeholder_contacts_and_invalid_production_urls_fail_before_provider_call(
        self,
    ):
        row = SimpleNamespace(amount_minor=10000, external_id="a" * 32)
        with patch.object(chapa, "chapa_request") as provider:
            with self.assertRaises(Problem) as caught:
                self.real_initialize(
                    row,
                    "passenger@travide.example",
                    "+251911223344",
                    "Offline Passenger",
                )
            self.assertEqual(caught.exception.code, "checkout_contact_invalid")
            provider.assert_not_called()
        production = fake.model_copy(
            update={"app_env": "production", "website_origin": "http://localhost:3000"}
        )
        with self.assertRaises(Problem) as caught:
            checkout_payload(
                row,
                "offline@example.com",
                "+251911223344",
                "Offline Passenger",
                production,
            )
        self.assertEqual(caught.exception.code, "checkout_configuration_invalid")

    def test_chapa_rejections_are_actionable_without_echoing_provider_payloads(self):
        sensitive = "private-provider-value"
        cases = [
            (401, {"message": sensitive}, "API key"),
            (403, {"message": sensitive}, "merchant setup"),
            (422, {"message": {"email": [sensitive]}}, "Personal details"),
            (422, {"errors": {"phone_number": [sensitive]}}, "Ethiopian mobile"),
            (400, {"message": {"callback_url": [sensitive]}}, "HTTPS"),
            (400, {"message": sensitive}, "contact support"),
        ]
        for status, payload, phrase in cases:
            with self.subTest(status=status, phrase=phrase):
                error = initialization_problem(status, payload)
                self.assertEqual(error.code, "checkout_rejected")
                self.assertIn(phrase, error.detail)
                self.assertNotIn(sensitive, error.detail)
        self.assertEqual(
            initialization_problem(422, {"message": {"tx_ref": ["Duplicate"]}}).code,
            "checkout_unavailable",
        )

    def test_definite_local_checkout_failures_do_not_leave_a_blocking_pending_attempt(
        self,
    ):
        self.gateway.side_effect = Problem(
            422, "checkout_contact_invalid", "Update your email."
        )
        with self.assertRaises(Problem):
            self.begin()
        self.assertIsNone(checkouts.current_checkout(self.db, self.buyer))
        self.assertEqual(self.db.scalar(select(Subscription)).status, "failed")

    def test_checkout_url_and_return_target_are_validated(self):
        row = SimpleNamespace(amount_minor=10000, external_id="a" * 32)
        # Call the real adapter rather than the fixture's initializer stub.
        real_initialize = self.real_initialize
        for url in (
            "http://chapa.co/pay",
            "https://chapa.co.evil.invalid/pay",
            "https://user:pass@chapa.co/pay",
        ):
            with patch.object(
                chapa,
                "chapa_request",
                return_value={"status": "success", "data": {"checkout_url": url}},
            ):
                with self.assertRaises(Problem):
                    real_initialize(row, "offline@example.com", "+12025550100")
        with patch.object(
            chapa,
            "chapa_request",
            return_value={
                "status": "success",
                "data": {"checkout_url": "https://checkout.chapa.co/offline"},
            },
        ) as provider:
            self.assertEqual(
                real_initialize(row, "offline@example.com", "+12025550100"),
                "https://checkout.chapa.co/offline",
            )
            body = provider.call_args.args[2]
            self.assertIn("/?payment=", body["return_url"])
            self.assertNotIn("/ride", body["return_url"])


class MigrationTests(unittest.TestCase):
    def test_existing_plan_price_and_store_configuration_survive_upgrade(self):
        engine = create_engine("sqlite://")
        cfg = Config()
        cfg.set_main_option(
            "script_location", str(Path(__file__).resolve().parents[1] / "migrations")
        )
        with (
            patch.object(database, "engine", engine),
            patch.object(database, "url", engine.url),
        ):
            command.upgrade(cfg, "0008")
            with engine.begin() as db:
                db.execute(
                    text(
                        "UPDATE subscription_plans SET default_minor=15000, android_product='offline-sku' WHERE id='monthly'"
                    )
                )
            command.upgrade(cfg, "head")
            with engine.connect() as db:
                row = db.execute(
                    text(
                        "SELECT default_minor,android_product,status,is_default FROM subscription_plans WHERE id='monthly'"
                    )
                ).one()
                self.assertEqual(tuple(row), (15000, "offline-sku", "published", 1))
                self.assertEqual(
                    db.execute(
                        text("SELECT version_num FROM alembic_version")
                    ).scalar(),
                    "0010",
                )
        engine.dispose()

    def test_empty_database_gets_a_published_100_birr_default(self):
        engine = create_engine("sqlite://")
        cfg = Config()
        cfg.set_main_option(
            "script_location", str(Path(__file__).resolve().parents[1] / "migrations")
        )
        with (
            patch.object(database, "engine", engine),
            patch.object(database, "url", engine.url),
        ):
            command.upgrade(cfg, "head")
            with engine.connect() as db:
                row = db.execute(
                    text(
                        "SELECT default_minor,status,is_default FROM subscription_plans WHERE id='monthly'"
                    )
                ).one()
                self.assertEqual(tuple(row), (10000, "published", 1))
        engine.dispose()


if __name__ == "__main__":
    unittest.main(verbosity=2)
