"""Offline admin CRUD checks: synthetic settings, SQLite FK enforcement, no providers."""

import asyncio
import sys
import unittest
from datetime import timedelta
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


def offline_only(event, args):
    if event == "open" and isinstance(args[0], (str, bytes)):
        filename = args[0].decode() if isinstance(args[0], bytes) else args[0]
        if Path(filename).name.lower().startswith(".env"):
            raise AssertionError("Env files are forbidden in offline checks.")
    if event in {"socket.connect", "socket.getaddrinfo"}:
        address = args[1] if event == "socket.connect" else args
        # Windows asyncio uses a loopback socket pair for its own wakeups.
        if not isinstance(address, tuple) or address[0] not in {"127.0.0.1", "::1"}:
            raise AssertionError("External services are forbidden in offline checks.")
    if event == "sqlite3.connect" and args[0] != ":memory:":
        raise AssertionError("Only isolated in-memory databases are allowed.")


sys.addaudithook(offline_only)

import httpx
from alembic import command
from alembic.config import Config
from fastapi import FastAPI
from sqlalchemy import create_engine, event, func, select, text
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool
from app.core import config

synthetic = config.Settings.model_construct(
    database_url="sqlite://",
    notification_email_enabled=False,
    notification_worker_enabled=False,
)
settings_patch = patch.object(config, "settings", return_value=synthetic)
settings_patch.start()

from app.api.dependencies import Actor, get_actor
from app.api.router import router
from app.core import database
from app.core.database import Base, get_db, utc_now
from app.core.problems import install_problem_handlers
from app.modules.access.models import AccountRole, Permission, Role, RolePermission
from app.modules.access.service import ROLE_PERMISSIONS
from app.modules.accounts.models import Account, AccountSession
from app.modules.accounts.profile_models import AccountProfile
from app.modules.admin_operations.creation import fingerprint
from app.modules.audit.models import AuditEvent
from app.modules.boarding_locations.models import BoardingLocation, LocationAlias
from app.modules.boarding_locations.terminal_models import (
    TerminalListing,
    TerminalRevision,
)
from app.modules.boarding_locations.transfer_models import TransferLink
from app.modules.content.duplicates import appearance_duplicate_report
from app.modules.content.models import AppearancePreset, SponsorAd
from app.modules.media.models import TerminalPhoto
from app.modules.notifications.models import NotificationEvent, NotificationRecipient
from app.modules.reviews.models import Report, Review
from app.modules.subscriptions.models import Plan, Subscription
from app.modules.transit_routes.models import RouteRevision, TransitRoute


def tearDownModule():
    settings_patch.stop()


class AdminCrudTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )

        @event.listens_for(self.engine, "connect")
        def foreign_keys(connection, _record):
            connection.execute("PRAGMA foreign_keys=ON")

        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine, expire_on_commit=False)
        self.admin_account = Account(
            id=str(uuid4()),
            email="operator@example.invalid",
            display_name="Offline operator",
            password_hash="unused",
        )
        self.user = Account(
            id=str(uuid4()),
            email="passenger@example.invalid",
            display_name="Offline passenger",
            password_hash="unused",
        )
        self.db.add_all([self.admin_account, self.user])
        self.db.add_all([Permission(code=code) for code in ROLE_PERMISSIONS["admin"]])
        self.db.add_all([Role(code=code, label=code) for code in ROLE_PERMISSIONS])
        self.db.flush()
        self.db.add(AccountRole(account_id=self.admin_account.id, role_code="admin"))
        self.db.add_all(
            [
                RolePermission(role_code="admin", permission_code=code)
                for code in ROLE_PERMISSIONS["admin"]
            ]
        )
        self.db.commit()
        self.admin = Actor(
            self.admin_account, set(ROLE_PERMISSIONS["admin"]), "offline"
        )
        self.actor = self.admin
        self.app = FastAPI()
        install_problem_handlers(self.app)

        @self.app.middleware("http")
        async def request_id(request, call_next):
            request.state.request_id = "offline"
            return await call_next(request)

        self.app.include_router(router)
        self.app.dependency_overrides[get_actor] = lambda: self.actor
        self.app.dependency_overrides[get_db] = lambda: self.db

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def request(self, method, path, body=None, key=None, actor=None):
        self.actor = actor or self.admin

        async def run():
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=self.app),
                base_url="http://offline.invalid",
                trust_env=False,
            ) as client:
                return await client.request(
                    method,
                    "/api/v1" + path,
                    json=body,
                    headers={"Idempotency-Key": str(key)} if key else {},
                )

        return asyncio.run(run())

    def preset(self, label="Snow", **extra):
        body = {
            "label": label,
            "light_primary": "#141414",
            "dark_primary": "#f5f5f5",
            "effect": "snow",
            **extra,
        }
        response = self.request("POST", "/admin/appearance", body, uuid4())
        self.assertEqual(response.status_code, 201, response.text)
        return response.json(), body

    def publish(self, row):
        response = self.request(
            "POST",
            f"/admin/appearance/{row['id']}/publish",
            {"version": row["version"]},
        )
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def route(self, published=True):
        row = TransitRoute(id=str(uuid4()), owner_id=self.user.id)
        self.db.add(row)
        self.db.flush()
        revision = RouteRevision(
            id=str(uuid4()),
            route_id=row.id,
            author_id=self.user.id,
            status="approved" if published else "pending",
            transport_mode="minibus",
            terminal_name="Start",
            destination_name="End",
            subcity="Offline",
            points=[],
            service_windows=[],
        )
        self.db.add(revision)
        self.db.flush()
        if published:
            row.published_revision_id = revision.id
        self.db.commit()
        return row, revision

    def terminal(self, name="Offline terminal"):
        location = BoardingLocation(
            id=str(uuid4()), name=name, kind="terminal", latitude=8.9, longitude=38.7
        )
        photo = TerminalPhoto(
            id=str(uuid4()),
            owner_id=self.user.id,
            storage_key=uuid4().hex + ".jpg",
            size_bytes=100,
        )
        self.db.add_all([location, photo])
        self.db.flush()
        listing = TerminalListing(
            id=str(uuid4()), owner_id=self.user.id, location_id=location.id
        )
        self.db.add(listing)
        self.db.flush()
        revision = TerminalRevision(
            id=str(uuid4()),
            terminal_id=listing.id,
            name=name,
            subcity="Offline",
            latitude=8.9,
            longitude=38.7,
            landmark="",
            photo_id=photo.id,
            status="approved",
        )
        self.db.add(revision)
        self.db.commit()
        return listing, revision, location

    def test_appearance_edit_publish_reset_delete_never_clone(self):
        row, body = self.preset()
        row = self.publish(row)
        edited = self.request(
            "PATCH",
            f"/admin/appearance/{row['id']}",
            {**body, "label": "Smaller snow", "version": row["version"]},
        )
        self.assertEqual(edited.status_code, 200, edited.text)
        row = edited.json()
        self.assertEqual(
            self.db.scalar(select(func.count()).select_from(AppearancePreset)), 1
        )
        self.assertEqual(
            self.request("POST", f"/admin/appearance/{row['id']}/restore").status_code,
            404,
        )
        self.assertEqual(
            self.request(
                "DELETE", f"/admin/appearance/{row['id']}?version={row['version']}"
            ).status_code,
            409,
        )
        reset = self.request(
            "POST",
            "/admin/appearance/reset",
            {"active_id": row["id"], "version": row["version"]},
        )
        self.assertEqual(reset.status_code, 200, reset.text)
        current = self.request("GET", f"/admin/appearance/{row['id']}").json()
        self.assertEqual(current["status"], "draft")
        self.assertIsNone(self.request("GET", "/content/home").json()["appearance"])
        url = f"/admin/appearance/{row['id']}?version={current['version']}"
        self.assertEqual(self.request("DELETE", url).status_code, 204)
        self.assertEqual(self.request("DELETE", url).status_code, 204)
        self.assertIsNone(self.db.get(AppearancePreset, row["id"]))
        self.assertEqual(
            self.db.scalar(
                select(func.count())
                .select_from(AuditEvent)
                .where(AuditEvent.action == "appearance.deleted")
            ),
            1,
        )

    def test_create_retries_reuse_the_record_and_never_resurrect_deleted_records(self):
        key = uuid4()
        body = {
            "label": "One preset",
            "light_primary": "#141414",
            "dark_primary": "#f5f5f5",
            "effect": "leaves",
        }
        first = self.request("POST", "/admin/appearance", body, key).json()
        second = self.request("POST", "/admin/appearance", body, key).json()
        self.assertEqual(first["id"], second["id"])
        self.assertEqual(
            self.request(
                "POST", "/admin/appearance", {**body, "label": "Changed"}, key
            ).status_code,
            409,
        )
        self.assertEqual(
            self.request(
                "DELETE", f"/admin/appearance/{first['id']}?version={first['version']}"
            ).status_code,
            204,
        )
        self.assertEqual(
            self.request("POST", "/admin/appearance", body, key).status_code, 409
        )
        self.assertEqual(
            self.db.scalar(select(func.count()).select_from(AppearancePreset)), 0
        )
        self.assertEqual(
            fingerprint({"permissions": {"routes.read", "routes.review"}}),
            fingerprint({"permissions": {"routes.review", "routes.read"}}),
        )

    def test_editing_an_old_published_preset_does_not_activate_it(self):
        old, body = self.preset("Old")
        old = self.publish(old)
        new, _ = self.preset("New")
        new = self.publish(new)
        response = self.request(
            "PATCH",
            f"/admin/appearance/{old['id']}",
            {**body, "effect": "leaves", "version": old["version"]},
        )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(
            self.request("GET", "/admin/appearance/current").json()["id"], new["id"]
        )
        self.assertEqual(
            self.request(
                "DELETE",
                f"/admin/appearance/{old['id']}?version={response.json()['version']}",
            ).status_code,
            204,
        )

    def test_reset_preserves_records_and_cancels_scheduled_activation(self):
        active, _ = self.preset("Current")
        active = self.publish(active)
        future, _ = self.preset(
            "Future", starts_at=(utc_now() + timedelta(days=2)).isoformat()
        )
        future = self.publish(future)
        self.assertEqual(
            self.request("GET", "/admin/appearance/current").json()["id"], active["id"]
        )
        response = self.request(
            "POST",
            "/admin/appearance/reset",
            {"active_id": active["id"], "version": active["version"]},
        )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(
            self.db.scalar(select(func.count()).select_from(AppearancePreset)), 2
        )
        self.assertTrue(
            all(
                row.status == "draft"
                for row in self.db.scalars(select(AppearancePreset))
            )
        )
        self.assertIsNone(self.request("GET", "/content/home").json()["appearance"])

    def test_stale_content_edits_and_deletes_are_rejected(self):
        row, body = self.preset()
        first = self.request(
            "PATCH",
            f"/admin/appearance/{row['id']}",
            {**body, "version": row["version"], "label": "First edit"},
        )
        self.assertEqual(first.status_code, 200, first.text)
        self.assertEqual(
            self.request(
                "PATCH",
                f"/admin/appearance/{row['id']}",
                {**body, "version": row["version"]},
            ).status_code,
            409,
        )
        self.assertEqual(
            self.request(
                "DELETE", f"/admin/appearance/{row['id']}?version={row['version']}"
            ).status_code,
            409,
        )
        self.assertEqual(self.db.get(AppearancePreset, row["id"]).label, "First edit")

    def test_sponsor_published_edit_and_physical_delete(self):
        key = uuid4()
        body = {
            "title": "Sponsor",
            "title_am": "Offline title",
            "title_om": "Offline title",
        }
        first = self.request("POST", "/admin/sponsor-ads", body, key)
        self.assertEqual(first.status_code, 201, first.text)
        row = first.json()
        self.assertEqual(
            self.request("POST", "/admin/sponsor-ads", body, key).json()["id"],
            row["id"],
        )
        row = self.request(
            "POST",
            f"/admin/sponsor-ads/{row['id']}/publish",
            {"version": row["version"]},
        ).json()
        edit = self.request(
            "PATCH",
            f"/admin/sponsor-ads/{row['id']}",
            {**body, "title": "Edited", "version": row["version"]},
        )
        self.assertEqual(edit.status_code, 200, edit.text)
        row = edit.json()
        self.assertEqual(
            self.request(
                "DELETE", f"/admin/sponsor-ads/{row['id']}?version={row['version']}"
            ).status_code,
            204,
        )
        self.assertEqual(self.request("GET", "/content/home").json()["ads"], [])
        self.assertIsNone(self.db.get(SponsorAd, row["id"]))

    def test_permissions_apply_to_every_admin_delete(self):
        actor = Actor(
            self.admin_account, self.admin.permissions - {"records.delete"}, "offline"
        )
        uid = uuid4()
        paths = [
            f"/admin/appearance/{uid}",
            f"/admin/sponsor-ads/{uid}",
            f"/admin/users/{uid}",
            "/admin/roles/custom",
            f"/admin/role-templates/{uid}",
            f"/admin/boarding-locations/{uid}",
            f"/admin/transfer-links/{uid}",
            f"/admin/routes/{uid}",
            f"/admin/terminals/{uid}",
            f"/admin/reports/{uid}",
            f"/admin/notifications/{uid}",
            "/billing/admin/plans/missing?version=1",
        ]
        for path in paths:
            with self.subTest(path=path):
                self.assertEqual(
                    self.request("DELETE", path, actor=actor).status_code, 403
                )

    def test_roles_templates_and_unused_user_crud_preserve_safeguards(self):
        key = uuid4()
        body = {
            "code": "custom-reader",
            "label": "Reader",
            "permissions": ["routes.read"],
        }
        response = self.request("POST", "/admin/roles", body, key)
        self.assertEqual(response.status_code, 201, response.text)
        role = response.json()
        self.assertEqual(
            self.request("POST", "/admin/roles", body, key).json()["code"], role["code"]
        )
        assignment = self.request(
            "PUT",
            f"/admin/users/{self.user.id}/roles/{role['code']}?version={self.user.version}",
        )
        self.assertEqual(assignment.status_code, 200, assignment.text)
        self.assertEqual(
            self.request(
                "DELETE", f"/admin/roles/{role['code']}?version={role['version']}"
            ).status_code,
            409,
        )
        revoke = self.request(
            "DELETE",
            f"/admin/users/{self.user.id}/roles/{role['code']}?version={assignment.json()['version']}",
        )
        self.assertEqual(revoke.status_code, 200, revoke.text)
        self.assertEqual(
            self.request(
                "DELETE", f"/admin/roles/{role['code']}?version={role['version']}"
            ).status_code,
            204,
        )
        self.assertIsNone(self.db.get(Role, role["code"]))
        self.assertEqual(
            self.request("DELETE", "/admin/roles/admin?version=1").status_code, 409
        )
        self.db.add(AccountProfile(account_id=self.user.id))
        self.db.add(
            AccountSession(
                token_digest="x" * 64,
                account_id=self.user.id,
                expires_at=utc_now() + timedelta(days=1),
            )
        )
        self.db.commit()
        self.assertEqual(
            self.request(
                "DELETE", f"/admin/users/{self.user.id}?version={self.user.version}"
            ).status_code,
            204,
        )
        self.assertIsNone(self.db.get(Account, self.user.id))
        self.assertEqual(
            self.request(
                "DELETE",
                f"/admin/users/{self.admin_account.id}?version={self.admin_account.version}",
            ).status_code,
            409,
        )
        template = self.request(
            "POST",
            "/admin/role-templates",
            {"label": "Template", "permissions": ["routes.read"]},
            uuid4(),
        )
        self.assertEqual(template.status_code, 201, template.text)
        data = template.json()
        edited = self.request(
            "PATCH",
            f"/admin/role-templates/{data['id']}",
            {
                "label": "Changed template",
                "permissions": ["routes.read"],
                "version": data["version"],
            },
        )
        self.assertEqual(edited.status_code, 200, edited.text)
        self.assertEqual(
            self.request(
                "DELETE",
                f"/admin/role-templates/{data['id']}?version={edited.json()['version']}",
            ).status_code,
            204,
        )

    def test_accounts_with_audit_or_payment_history_are_protected(self):
        plan = Plan(id="monthly", name="Monthly", status="published", is_default=True)
        self.db.add(plan)
        self.db.flush()
        self.db.add(
            Subscription(
                id=str(uuid4()),
                account_id=self.user.id,
                provider="chapa",
                external_id=uuid4().hex,
                plan_id=plan.id,
                status="failed",
            )
        )
        self.db.commit()
        response = self.request(
            "DELETE", f"/admin/users/{self.user.id}?version={self.user.version}"
        )
        self.assertEqual(response.status_code, 409, response.text)
        self.assertIn("subscriptions", response.json()["detail"])
        self.assertIsNotNone(self.db.get(Account, self.user.id))

    def test_route_delete_blocks_feedback_and_removes_unused_aggregate_once(self):
        route, revision = self.route()
        review = Review(
            id=str(uuid4()),
            account_id=self.user.id,
            target_kind="route",
            target_id=route.id,
            rating=4,
            note="Offline",
        )
        self.db.add(review)
        self.db.commit()
        url = f"/admin/routes/{route.id}?revision_id={revision.id}&version={revision.version}"
        self.assertEqual(self.request("DELETE", url).status_code, 409)
        self.db.delete(review)
        self.db.commit()
        response = self.request("DELETE", url)
        self.assertEqual(response.status_code, 204, response.text)
        self.assertIsNone(self.db.get(TransitRoute, route.id))
        self.assertIsNone(self.db.get(RouteRevision, revision.id))
        self.assertEqual(self.request("DELETE", url).status_code, 204)
        self.assertEqual(
            self.db.scalar(select(func.count()).select_from(NotificationEvent)), 1
        )

    def test_latest_route_revision_prevents_stale_aggregate_deletion(self):
        route, old = self.route()
        fresh = RouteRevision(
            id=str(uuid4()),
            route_id=route.id,
            author_id=self.user.id,
            status="pending",
            transport_mode="minibus",
            terminal_name="New start",
            destination_name="End",
            subcity="Offline",
            points=[],
            service_windows=[],
            created_at=old.created_at + timedelta(seconds=2),
        )
        self.db.add(fresh)
        self.db.commit()
        table = self.request("GET", "/admin/tables/submissions")
        self.assertEqual(table.status_code, 200, table.text)
        self.assertEqual(
            (table.json()["total"], table.json()["items"][0]["id"]), (1, fresh.id)
        )
        self.assertEqual(
            self.request(
                "DELETE",
                f"/admin/routes/{route.id}?revision_id={old.id}&version={old.version}",
            ).status_code,
            409,
        )

    def test_terminals_transfers_locations_and_aliases_have_guarded_deletes(self):
        listing, revision, start = self.terminal("Start")
        _, _, end = self.terminal("End")
        key = uuid4()
        alias = self.request(
            "POST",
            f"/admin/boarding-locations/{start.id}/aliases",
            {"name": "Alternate"},
            key,
        )
        self.assertEqual(alias.status_code, 201, alias.text)
        self.assertEqual(
            self.request(
                "POST",
                f"/admin/boarding-locations/{start.id}/aliases",
                {"name": "Alternate"},
                key,
            ).json()["id"],
            alias.json()["id"],
        )
        self.assertEqual(
            self.request(
                "POST",
                f"/admin/boarding-locations/{start.id}/aliases",
                {"name": "alternate"},
                uuid4(),
            ).status_code,
            409,
        )
        link = self.request(
            "POST",
            "/admin/transfer-links",
            {
                "from_location_id": start.id,
                "to_location_id": end.id,
                "distance_m": 100,
                "instructions": "Walk along the path",
            },
            uuid4(),
        )
        self.assertEqual(link.status_code, 201, link.text)
        data = link.json()
        terminal_url = f"/admin/terminals/{listing.id}?revision_id={revision.id}&version={revision.version}"
        self.assertEqual(self.request("DELETE", terminal_url).status_code, 409)
        self.assertEqual(
            self.request(
                "DELETE",
                f"/admin/boarding-locations/{start.id}?version={start.version}",
            ).status_code,
            409,
        )
        self.assertEqual(
            self.request(
                "DELETE",
                f"/admin/transfer-links/{data['id']}?version={data['version']}",
            ).status_code,
            204,
        )
        self.assertIsNone(self.db.get(TransferLink, data["id"]))
        self.assertEqual(self.request("DELETE", terminal_url).status_code, 204)
        self.assertEqual(
            self.request(
                "DELETE",
                f"/admin/boarding-locations/{start.id}?version={start.version}",
            ).status_code,
            204,
        )
        self.assertIsNone(self.db.get(BoardingLocation, start.id))
        self.assertEqual(
            self.db.scalar(select(func.count()).select_from(LocationAlias)), 0
        )

    def test_reports_support_versioned_resolution_and_delete(self):
        route, _ = self.route()
        response = self.request(
            "POST",
            "/reports",
            {"target_kind": "route", "target_id": route.id, "reason": "Offline report"},
        )
        self.assertEqual(response.status_code, 201, response.text)
        report_id = response.json()["id"]
        row = self.request("GET", f"/admin/reports/{report_id}").json()
        resolved = self.request(
            "POST",
            f"/admin/reports/{report_id}/resolve",
            {"resolution": "Reviewed offline", "version": row["version"]},
        )
        self.assertEqual(resolved.status_code, 200, resolved.text)
        self.assertEqual(
            self.request(
                "DELETE", f"/admin/reports/{report_id}?version={row['version']}"
            ).status_code,
            409,
        )
        self.assertEqual(
            self.request(
                "DELETE",
                f"/admin/reports/{report_id}?version={resolved.json()['version']}",
            ).status_code,
            204,
        )
        self.assertIsNone(self.db.get(Report, report_id))

    def test_notification_cancel_and_delete_are_separate_and_history_is_protected(self):
        body = {
            "title": "Offline",
            "title_am": "Offline title",
            "body": "Offline announcement",
            "body_am": "Offline announcement",
        }
        key = uuid4()
        first = self.request("POST", "/admin/notifications", body, key)
        self.assertEqual(first.status_code, 201, first.text)
        row = first.json()
        self.assertEqual(
            self.request("POST", "/admin/notifications", body, key).json()["id"],
            row["id"],
        )
        edit = self.request(
            "PATCH",
            f"/admin/notifications/{row['id']}",
            {**body, "title": "Edited", "version": row["version"]},
        )
        self.assertEqual(edit.status_code, 200, edit.text)
        row = edit.json()
        published = self.request(
            "POST",
            f"/admin/notifications/{row['id']}/publish",
            {
                "scheduled_at": (utc_now() + timedelta(days=1)).isoformat(),
                "version": row["version"],
            },
        )
        self.assertEqual(published.status_code, 200, published.text)
        row = published.json()
        cancelled = self.request(
            "POST", f"/admin/notifications/{row['id']}/cancel?version={row['version']}"
        )
        self.assertEqual(cancelled.status_code, 204, cancelled.text)
        row = self.request("GET", f"/admin/notifications/{row['id']}").json()
        self.assertEqual(row["status"], "cancelled")
        self.assertEqual(
            self.request(
                "DELETE", f"/admin/notifications/{row['id']}?version={row['version']}"
            ).status_code,
            204,
        )
        auto = NotificationEvent(
            id=str(uuid4()),
            dedupe_key="offline:auto",
            title="Automatic",
            title_am="Automatic",
            body="Body",
            body_am="Body",
            category="routes",
            automatic=True,
            status="published",
        )
        self.db.add(auto)
        self.db.flush()
        self.db.add(NotificationRecipient(event_id=auto.id, account_id=self.user.id))
        self.db.commit()
        self.assertEqual(
            self.request(
                "DELETE", f"/admin/notifications/{auto.id}?version={auto.version}"
            ).status_code,
            409,
        )
        self.assertIsNotNone(
            self.db.get(NotificationRecipient, (auto.id, self.user.id))
        )

    def test_pagination_clamps_after_delete_and_sort_is_allowlisted(self):
        first, _ = self.preset("First")
        second, _ = self.preset("Second")
        page = self.request(
            "GET", "/admin/tables/appearance?page=2&page_size=1&sort=label"
        )
        self.assertEqual(page.status_code, 200, page.text)
        self.assertEqual((page.json()["page"], page.json()["total"]), (2, 2))
        self.assertEqual(
            self.request(
                "DELETE",
                f"/admin/appearance/{second['id']}?version={second['version']}",
            ).status_code,
            204,
        )
        page = self.request(
            "GET", "/admin/tables/appearance?page=2&page_size=1&sort=label"
        ).json()
        self.assertEqual(
            (page["page"], page["total"], page["items"][0]["id"]), (1, 1, first["id"])
        )
        self.assertEqual(
            self.request(
                "GET", "/admin/tables/appearance?sort=unsupported"
            ).status_code,
            422,
        )

    def test_duplicate_report_uses_restore_provenance_instead_of_names(self):
        original, _ = self.preset("Same label")
        copy, _ = self.preset("Same label")
        self.assertEqual(appearance_duplicate_report(self.db), [])
        self.db.add(
            AuditEvent(
                id=str(uuid4()),
                actor_id=self.admin_account.id,
                action="appearance.restored",
                target_id=copy["id"],
                details={"previous_id": original["id"]},
            )
        )
        self.db.commit()
        report = appearance_duplicate_report(self.db)
        self.assertEqual(len(report), 1)
        self.assertEqual(
            (report[0]["id"], report[0]["source_id"]), (copy["id"], original["id"])
        )
        self.assertTrue(report[0]["can_delete"])
        self.assertEqual(
            self.db.scalar(select(func.count()).select_from(AppearancePreset)), 2
        )


class CrudMigrationTests(unittest.TestCase):
    def test_existing_archives_become_deletable_without_purging_records_or_granting_custom_roles_delete(
        self,
    ):
        engine = create_engine("sqlite://")
        cfg = Config()
        cfg.set_main_option(
            "script_location", str(Path(__file__).resolve().parents[1] / "migrations")
        )
        with (
            patch.object(database, "engine", engine),
            patch.object(database, "url", engine.url),
        ):
            command.upgrade(cfg, "0009")
            uid = str(uuid4())
            with engine.begin() as db:
                db.execute(
                    text(
                        "INSERT INTO appearance_presets (id,label,palette,effect,status,created_at,updated_at) VALUES (:id,'Old copy','{}','snow','archived',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)"
                    ),
                    {"id": uid},
                )
                db.execute(
                    text(
                        "INSERT INTO roles (code,label) VALUES ('custom-archiver','Custom')"
                    )
                )
                db.execute(
                    text(
                        "INSERT INTO permissions (code) VALUES ('routes.archive') ON CONFLICT DO NOTHING"
                    )
                )
                db.execute(
                    text(
                        "INSERT INTO role_permissions (role_code,permission_code) VALUES ('custom-archiver','routes.archive')"
                    )
                )
                db.execute(
                    text(
                        "INSERT INTO role_templates (id,label,permissions,created_at,updated_at) VALUES (:id,'Legacy template','[\"routes.archive\",\"routes.read\"]',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)"
                    ),
                    {"id": str(uuid4())},
                )
            command.upgrade(cfg, "head")
            with engine.connect() as db:
                self.assertEqual(
                    tuple(
                        db.execute(
                            text("SELECT id,status,version FROM appearance_presets")
                        ).one()
                    ),
                    (uid, "draft", 1),
                )
                self.assertEqual(
                    db.execute(
                        text(
                            "SELECT count(*) FROM role_permissions WHERE role_code='admin' AND permission_code='records.delete'"
                        )
                    ).scalar(),
                    1,
                )
                self.assertEqual(
                    db.execute(
                        text(
                            "SELECT count(*) FROM role_permissions WHERE role_code='custom-archiver'"
                        )
                    ).scalar(),
                    0,
                )
                self.assertEqual(
                    db.execute(
                        text("SELECT version_num FROM alembic_version")
                    ).scalar(),
                    "0010",
                )
        engine.dispose()


if __name__ == "__main__":
    unittest.main(verbosity=2)
