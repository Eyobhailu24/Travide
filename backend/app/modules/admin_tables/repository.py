from dataclasses import dataclass
from datetime import UTC, datetime

from app.core.problems import Problem
from app.modules.access.admin_models import RoleTemplate
from app.modules.access.models import AccountRole, Role, RolePermission
from app.modules.access.service import ROLE_PERMISSIONS
from app.modules.accounts.models import Account
from app.modules.accounts.profile_models import AccountProfile
from app.modules.audit.models import AuditEvent
from app.modules.boarding_locations.models import BoardingLocation
from app.modules.boarding_locations.repository import (
    filter_location_names,
)
from app.modules.boarding_locations.services.transfers import transfer_view
from app.modules.boarding_locations.terminal_models import (
    TerminalListing,
    TerminalRevision,
)
from app.modules.boarding_locations.terminal_repository import latest_approved_terminal
from app.modules.boarding_locations.transfer_models import TransferLink
from app.modules.content.models import AppearancePreset, SponsorAd
from app.modules.reviews.models import Report
from app.modules.subscriptions.models import Subscription
from app.modules.transit_routes.models import RouteRevision, TransitRoute
from sqlalchemy import func, or_, select
from sqlalchemy.orm import aliased


@dataclass(frozen=True)
class TableSpec:
    model: type
    permission: str
    fields: tuple[str, ...]
    search: tuple[str, ...]
    default: str


SPECS = {
    "users": TableSpec(
        Account,
        "access.manage",
        ("display_name", "email", "active"),
        ("display_name", "email"),
        "display_name",
    ),
    "roles": TableSpec(
        Role, "access.manage", ("code", "label"), ("code", "label"), "label"
    ),
    "templates": TableSpec(
        RoleTemplate, "access.manage", ("label", "updated_at"), ("label",), "label"
    ),
    "directory": TableSpec(
        BoardingLocation,
        "routes.review",
        ("name", "kind", "updated_at"),
        ("name", "landmark"),
        "name",
    ),
    "reports": TableSpec(
        Report,
        "reviews.manage",
        ("reason", "status", "target_kind", "created_at", "updated_at"),
        ("reason",),
        "-updated_at",
    ),
    "sponsors": TableSpec(
        SponsorAd,
        "ads.manage",
        ("title", "status", "updated_at"),
        ("title", "title_am"),
        "-updated_at",
    ),
    "appearance": TableSpec(
        AppearancePreset,
        "appearance.publish",
        ("label", "status", "updated_at"),
        ("label",),
        "-updated_at",
    ),
    "billing": TableSpec(
        Subscription,
        "billing.manage",
        ("provider", "status", "valid_until", "amount_minor", "updated_at"),
        ("provider", "account_id", "plan_id"),
        "-updated_at",
    ),
    "audit": TableSpec(
        AuditEvent,
        "access.manage",
        ("action", "created_at"),
        ("action",),
        "-created_at",
    ),
    "terminals": TableSpec(
        TerminalRevision,
        "routes.review",
        ("name", "status", "subcity", "updated_at"),
        ("name", "subcity", "landmark"),
        "-updated_at",
    ),
    "submissions": TableSpec(
        RouteRevision,
        "routes.review",
        (
            "terminal_name",
            "destination_name",
            "transport_mode",
            "subcity",
            "status",
            "updated_at",
        ),
        ("terminal_name", "destination_name", "subcity"),
        "-updated_at",
    ),
    "transfers": TableSpec(
        TransferLink,
        "routes.review",
        ("distance_m", "updated_at"),
        ("instructions",),
        "-updated_at",
    ),
}


def table_spec(resource):
    if resource not in SPECS:
        raise Problem(404, "table_not_found", "Table not found.")
    return SPECS[resource]


STATUS_VALUES = {
    "users": {"active", "suspended"},
    "reports": {"open", "recheck", "resolved"},
    "terminals": {"pending", "approved", "changes_requested"},
    "submissions": {"draft", "pending", "approved", "changes_requested", "discarded"},
    "sponsors": {"draft", "published"},
    "appearance": {"draft", "published"},
    "billing": {"pending", "active", "expired", "refunded", "failed", "cancelled"},
}


def statement_for(resource, spec, query):
    model = spec.model
    statement = select(model)
    if resource == "directory":
        statement = select(BoardingLocation)
    if resource == "submissions":
        statement = statement.join(
            TransitRoute, TransitRoute.id == RouteRevision.route_id
        )
        if query.status == "approved":
            statement = statement.where(
                TransitRoute.published_revision_id == RouteRevision.id
            )
    if resource == "terminals":
        statement = statement.join(TerminalListing)
        if query.status == "approved":
            statement = statement.where(
                TerminalRevision.id == latest_approved_terminal()
            )
    if resource == "submissions" and not query.status:
        latest = aliased(RouteRevision)
        statement = statement.where(
            RouteRevision.id
            == select(latest.id)
            .where(latest.route_id == TransitRoute.id)
            .order_by(latest.created_at.desc(), latest.id.desc())
            .limit(1)
            .scalar_subquery()
        )
    if resource == "terminals" and not query.status:
        latest = aliased(TerminalRevision)
        statement = statement.where(
            TerminalRevision.id
            == select(latest.id)
            .where(latest.terminal_id == TerminalListing.id)
            .order_by(latest.created_at.desc(), latest.id.desc())
            .limit(1)
            .scalar_subquery()
        )
    if query.q:
        if resource == "billing":
            statement = statement.join(
                Account, Account.id == Subscription.account_id
            ).where(
                or_(
                    Account.display_name.icontains(query.q, autoescape=True),
                    Account.email.icontains(query.q, autoescape=True),
                    Subscription.account_id.icontains(query.q, autoescape=True),
                    Subscription.provider.icontains(query.q, autoescape=True),
                    Subscription.plan_id.icontains(query.q, autoescape=True),
                    (Subscription.provider == "chapa")
                    & Subscription.external_id.icontains(query.q, autoescape=True),
                )
            )
        else:
            statement = text_search(statement, resource, spec, query.q)
    if query.status:
        if query.status not in STATUS_VALUES.get(resource, set()):
            raise Problem(422, "invalid_filter", "Choose a supported status.")
        if resource == "billing":
            statement = statement.where(billing_status_column() == query.status)
        elif resource == "users":
            statement = statement.where(Account.active == (query.status == "active"))
        elif hasattr(model, "status"):
            statement = statement.where(model.status == query.status)
        else:
            raise Problem(422, "invalid_filter", "This table has no status filter.")
    if query.mode and resource == "submissions":
        statement = statement.where(RouteRevision.transport_mode == query.mode)
    return statement


def text_search(statement, resource, spec, q):
    model = spec.model
    return (
        filter_location_names(statement, q)
        if resource == "directory"
        else statement.where(
            or_(
                *(
                    getattr(model, field).icontains(q, autoescape=True)
                    for field in spec.search
                )
            )
        )
    )


def billing_status_column():
    from app.core.database import utc_now
    from sqlalchemy import and_, case

    return case(
        (
            and_(
                Subscription.status == "active", Subscription.valid_until <= utc_now()
            ),
            "expired",
        ),
        else_=Subscription.status,
    )


def row_view(db, resource, row):
    if resource == "billing":
        from app.core.database import utc_now
        from app.modules.accounts.services.onboarding import comparable_time

        account = db.get(Account, row.account_id)
        status = (
            "expired"
            if row.status == "active"
            and row.valid_until
            and comparable_time(row.valid_until) <= utc_now()
            else row.status
        )
        fields = (
            "id",
            "account_id",
            "provider",
            "plan_id",
            "plan_version",
            "amount_minor",
            "currency",
            "valid_until",
            "verified_at",
            "created_at",
            "updated_at",
        )
        return {key: serialize_value(getattr(row, key)) for key in fields} | {
            "status": status,
            "account_name": account.display_name if account else row.account_id,
            "payment_reference": row.external_id if row.provider == "chapa" else None,
        }

    if resource == "appearance":
        from app.modules.content.repository import active

        current = db.scalar(active(AppearancePreset).limit(1))
        return {
            column.key: serialize_value(getattr(row, column.key))
            for column in row.__table__.columns
        } | {"is_active": bool(current and current.id == row.id)}
    if resource == "users":
        profile = db.get(AccountProfile, row.id)
        return {
            "id": row.id,
            "version": row.version,
            "display_name": row.display_name,
            "email": row.email,
            "active": row.active,
            "verified": bool(
                profile and profile.email_verified_at and profile.phone_verified_at
            ),
            "roles": list(
                db.scalars(
                    select(AccountRole.role_code).where(
                        AccountRole.account_id == row.id
                    )
                )
            ),
        }
    if resource == "roles":
        return {
            "code": row.code,
            "version": row.version,
            "label": row.label,
            "built_in": row.code in ROLE_PERMISSIONS,
            "permissions": list(
                db.scalars(
                    select(RolePermission.permission_code).where(
                        RolePermission.role_code == row.code
                    )
                )
            ),
        }
    if resource == "transfers":
        return transfer_view(db, row)
    return {
        column.key: serialize_value(getattr(row, column.key))
        for column in row.__table__.columns
        if column.key != "external_id"
    }


def read_table(db, resource, spec, query):
    statement = statement_for(resource, spec, query)
    sort = query.sort or spec.default
    field = sort.removeprefix("-")
    if field not in spec.fields:
        raise Problem(422, "invalid_sort", "Choose a supported sort column.")
    column = (
        billing_status_column()
        if resource == "billing" and field == "status"
        else getattr(spec.model, field)
    )
    pk = getattr(spec.model, "code" if resource == "roles" else "id")
    order = (
        (column.desc().nulls_last(), pk.desc())
        if sort.startswith("-")
        else (column.asc().nulls_last(), pk.asc())
    )
    total = db.scalar(
        select(func.count()).select_from(statement.order_by(None).subquery())
    )
    page_count = max(1, (total + query.page_size - 1) // query.page_size)
    page = min(query.page, page_count)
    rows = db.scalars(
        statement.order_by(*order)
        .offset((page - 1) * query.page_size)
        .limit(query.page_size)
    )
    return {
        "items": [row_view(db, resource, row) for row in rows],
        "total": total,
        "page": page,
        "page_size": query.page_size,
        "page_count": page_count,
        "next_cursor": None,
        "has_more": page < page_count,
    }


def serialize_value(value):
    return (
        value.replace(tzinfo=UTC)
        if isinstance(value, datetime) and value.tzinfo is None
        else value
    )
