import base64
import json
from typing import Annotated, Literal

from app.api.dependencies import (
    Actor,
    Credentials,
    CurrentActor,
    Db,
    require_permission,
)
from app.core.config import settings
from app.core.database import utc_now
from app.core.pagination import PageQuery, SortOrder, paginate
from app.core.problems import Problem
from app.integrations.payment_providers.native import (
    apple_components,
    apple_entitlement,
    google_entitlement,
    google_payload,
)
from app.modules.audit.service import record_event
from app.modules.subscriptions.models import Plan, Subscription
from app.modules.subscriptions.repository import plan_view
from app.modules.subscriptions.service import (
    access_state,
    plan_for,
    remember_native,
    require_verified,
)
from app.modules.subscriptions.services.checkouts import verify_chapa
from app.modules.transit_routes.routes.dependencies import PageCursor, PageLimit
from fastapi import APIRouter, Depends
from google.auth.transport.requests import Request as GoogleRequest
from google.oauth2.id_token import verify_oauth2_token
from pydantic import BaseModel, Field
from sqlalchemy import select

router = APIRouter(prefix="/billing", tags=["Subscriptions"])
BillingAdmin = Annotated[
    Actor, Depends(require_permission("staff.enter", "billing.manage"))
]


class Reference(BaseModel):
    reference: str = Field(pattern=r"^[0-9a-f]{32}$")


class NativePurchase(BaseModel):
    provider: Literal["android", "ios"]
    reference: str = Field(min_length=4, max_length=500, pattern=r"^[A-Za-z0-9_.:-]+$")


class PlanEdit(BaseModel):
    default_minor: int = Field(ge=100, le=20_000_000)
    android_product: str | None = Field(default=None, max_length=120)
    android_offer: str | None = Field(default=None, max_length=120)
    ios_product: str | None = Field(default=None, max_length=120)
    android_price_label: str | None = Field(default=None, max_length=60)
    ios_price_label: str | None = Field(default=None, max_length=60)


def subscription_view(row: Subscription):
    return {
        "id": row.id,
        "account_id": row.account_id,
        "provider": row.provider,
        "status": row.status,
        "total_minor": row.amount_minor,
        "currency": row.currency,
        "valid_until": row.valid_until,
        "updated_at": row.updated_at,
    }


@router.get("/plan")
def subscription_offer(db: Db):
    result = plan_view(plan_for(db))
    store_plan = db.get(Plan, "monthly")
    if store_plan:
        for key in (
            "android_product",
            "android_offer",
            "ios_product",
            "android_price_label",
            "ios_price_label",
        ):
            result[key] = getattr(store_plan, key)
    return result


@router.get("/access")
def current_access(db: Db, actor: CurrentActor):
    return access_state(db, actor)


@router.api_route(
    "/chapa/callback/{reference}", methods=["GET", "POST"], include_in_schema=False
)
def chapa_callback(reference: str, db: Db):
    verify_chapa(db, Reference(reference=reference).reference)
    return {"received": True}


def check_native(db, provider, reference, account_id=None):
    plan = db.get(Plan, "monthly")
    product = plan.android_product if provider == "android" else plan.ios_product
    if not product:
        raise Problem(
            503, "offer_unavailable", "No subscription offer is approved on this store."
        )
    checked = utc_now()
    if provider == "android":
        owner, end, active = google_entitlement(google_payload(reference), product)
        external_id = reference
    else:
        owner, external_id, end, active = apple_entitlement(reference, product)
    known = db.scalar(
        select(Subscription).where(
            Subscription.provider == provider, Subscription.external_id == external_id
        )
    )
    owner = str(owner).lower() if owner else (known.account_id if known else None)
    if not owner or (account_id and owner != account_id):
        raise Problem(
            403,
            "purchase_account_mismatch",
            "This purchase belongs to another account or has no Travide account identifier.",
        )
    if not account_id and known is None:
        # A new grant is claimed by the signed-in app; notifications update already-linked grants.
        return
    remember_native(
        db,
        account_id=owner,
        provider=provider,
        external_id=external_id,
        product=product,
        valid_until=end,
        active=active,
        checked_at=checked,
    )


@router.post("/native-purchases")
def confirm_native(body: NativePurchase, db: Db, actor: CurrentActor):
    require_verified(db, actor)
    check_native(db, body.provider, body.reference, actor.account.id)
    return access_state(db, actor)


class AppleNotification(BaseModel):
    signedPayload: str = Field(max_length=80_000)


@router.post("/notifications/apple", include_in_schema=False)
def apple_notification(body: AppleNotification, db: Db):
    from appstoreserverlibrary.signed_data_verifier import VerificationException

    _, verifier = apple_components()
    try:
        event = verifier.verify_and_decode_notification(body.signedPayload)
        if event.data and event.data.signedTransactionInfo:
            transaction = verifier.verify_and_decode_signed_transaction(
                event.data.signedTransactionInfo
            )
            check_native(db, "ios", transaction.transactionId)
    except VerificationException:
        raise Problem(
            403, "invalid_store_notification", "Invalid App Store notification."
        ) from None
    return {"received": True}


@router.post("/notifications/google", include_in_schema=False)
def google_notification(body: dict, db: Db, credentials: Credentials):
    cfg = settings()
    if (
        not credentials
        or not cfg.play_notification_audience
        or not cfg.play_notification_email
    ):
        raise Problem(
            403, "invalid_store_notification", "Invalid Google Play notification."
        )
    try:
        claims = verify_oauth2_token(
            credentials.credentials, GoogleRequest(), cfg.play_notification_audience
        )
        if claims.get("email") != cfg.play_notification_email or not claims.get(
            "email_verified"
        ):
            raise ValueError
        payload = json.loads(base64.b64decode(body["message"]["data"], validate=True))
        if payload.get("packageName") != cfg.play_package_name:
            raise ValueError
    except (ValueError, KeyError, TypeError):
        raise Problem(
            403, "invalid_store_notification", "Invalid Google Play notification."
        ) from None
    if notification := payload.get("subscriptionNotification"):
        check_native(db, "android", notification["purchaseToken"])
    return {"received": True}


@router.patch("/admin/plan")
def edit_plan(body: PlanEdit, db: Db, actor: BillingAdmin):
    if (body.android_product and not body.android_price_label) or (
        body.ios_product and not body.ios_price_label
    ):
        raise Problem(
            422,
            "missing_store_price",
            "Record the approved store price before enabling an offer.",
        )
    row = db.get(Plan, "monthly")
    for key, value in body.model_dump().items():
        setattr(row, key, value)
    row.version += 1
    row.updated_at = utc_now()
    record_event(db, actor.account.id, "billing.plan_updated", "monthly")
    db.commit()
    return plan_view(row)


@router.get("/admin/subscriptions")
def subscriptions(
    db: Db,
    _actor: BillingAdmin,
    limit: PageLimit = 25,
    cursor: PageCursor = None,
    sort: SortOrder = "-updated_at",
    status: Literal["pending", "active", "expired", "refunded"] | None = None,
):
    statement = select(Subscription)
    if status:
        statement = statement.where(Subscription.status == status)
    rows, next_cursor, has_more = paginate(
        db,
        statement,
        Subscription,
        PageQuery(limit, cursor, sort, f"subscriptions:{status}"),
    )
    return {
        "items": [subscription_view(row) for row in rows],
        "next_cursor": next_cursor,
        "has_more": has_more,
    }
