from calendar import monthrange
from decimal import Decimal, InvalidOperation
from uuid import uuid4

from app.core.config import settings
from app.core.database import utc_now
from app.core.problems import Problem
from app.integrations.payment_providers import chapa
from app.modules.accounts.models import Account
from app.modules.accounts.services.onboarding import comparable_time
from app.modules.audit.service import record_event
from app.modules.notifications.services.events import enqueue_event
from app.modules.subscriptions.models import Subscription
from app.modules.subscriptions.repository import get_plan
from app.modules.subscriptions.service import access_state, require_verified
from sqlalchemy import select


def checkout_view(row):
    status = row.status
    if (
        status == "active"
        and row.valid_until
        and comparable_time(row.valid_until) <= utc_now()
    ):
        status = "expired"
    return {
        "reference": row.external_id,
        "status": status,
        "url": row.checkout_url,
        "plan_id": row.plan_id,
        "amount_minor": row.amount_minor,
        "currency": row.currency,
        "valid_until": row.valid_until,
    }


def current_checkout(db, actor):
    return db.scalar(
        select(Subscription)
        .where(
            Subscription.account_id == actor.account.id,
            Subscription.provider == "chapa",
            Subscription.status == "pending",
        )
        .order_by(Subscription.created_at.desc(), Subscription.id)
        .limit(1)
    )


def begin_checkout(db, actor, body):
    if not settings().chapa_secret_key:
        raise Problem(
            503, "checkout_unavailable", "Chapa checkout has not been configured."
        )
    profile = require_verified(db, actor)
    db.scalar(select(Account).where(Account.id == actor.account.id).with_for_update())
    key = str(body.idempotency_key)
    row = db.scalar(
        select(Subscription).where(
            Subscription.account_id == actor.account.id,
            Subscription.checkout_key == key,
        )
    )
    if row:
        if row.plan_id != body.plan_id or row.plan_version != body.plan_version:
            raise Problem(
                409, "checkout_key_reused", "Start a new checkout for this plan."
            )
        if row.status != "pending":
            raise Problem(
                409,
                "checkout_finished",
                "This payment has already been processed. Refresh your pass.",
            )
        if row.checkout_url:
            return checkout_view(row)
        raise Problem(
            409,
            "checkout_pending",
            "Checkout is still pending. Check payment before trying again.",
        )
    pending = current_checkout(db, actor)
    if pending:
        raise Problem(
            409,
            "checkout_pending",
            "Resume or check your existing payment before starting another.",
        )
    if access_state(db, actor)["state"] in {"active", "staff"}:
        raise Problem(
            409, "subscription_already_active", "Your account already has access."
        )
    plan = get_plan(db, body.plan_id, lock=True)
    if plan.status != "published" or not plan.chapa_enabled:
        raise Problem(
            409, "plan_unavailable", "This plan is unavailable for Chapa checkout."
        )
    if plan.version != body.plan_version:
        raise Problem(
            409,
            "plan_changed",
            "The price or plan changed. Review the current offer before paying.",
        )
    row = Subscription(
        id=str(uuid4()),
        external_id=uuid4().hex,
        account_id=actor.account.id,
        provider="chapa",
        product=plan.id,
        plan_id=plan.id,
        plan_version=plan.version,
        checkout_key=key,
        amount_minor=plan.default_minor,
        currency="ETB",
        status="pending",
    )
    db.add(row)
    record_event(
        db, actor.account.id, "billing.checkout_started", row.id, plan_id=plan.id
    )
    db.commit()
    try:
        url = chapa.initialize(
            row, actor.account.email, profile.phone, actor.account.display_name
        )
    except Problem as error:
        if error.code in {
            "checkout_rejected",
            "checkout_contact_invalid",
            "checkout_configuration_invalid",
        }:
            row.status = "failed"
            row.updated_at = utc_now()
            db.commit()
        raise
    row.checkout_url = url
    db.commit()
    return checkout_view(row)


def notify_pass(db, row):
    enqueue_event(
        db,
        key=f"chapa:{row.id}:{row.status}",
        title="Pass status updated",
        title_am="የደንበኝነት ሁኔታ ተዘምኗል",
        title_om="Haalli paasii haaromfameera",
        body="Your pass status changed. Open My pass for details.",
        body_am="የደንበኝነትዎ ሁኔታ ተቀይሯል። ዝርዝሩን ለማየት ደንበኝነትዎን ይክፈቱ።",
        body_om="Haalli paasii kee jijjiirameera. Bal’inaaf Paasii koo bani.",
        category="account",
        target_kind="subscription",
        account_id=row.account_id,
    )


def verify_chapa(db, reference, account_id=None):
    query = select(Subscription).where(
        Subscription.external_id == reference, Subscription.provider == "chapa"
    )
    row = db.scalar(query)
    if row is None or (account_id and row.account_id != account_id):
        raise Problem(404, "checkout_not_found", "Payment not found.")
    payload = chapa.chapa_request("GET", f"verify/{reference}")
    result = payload.get("data")
    if payload.get("status") != "success" or not isinstance(result, dict):
        raise Problem(
            503,
            "verification_unavailable",
            "Payment has not been confirmed. Check again shortly.",
        )
    row = db.scalar(query.with_for_update().execution_options(populate_existing=True))
    try:
        matches = (
            result.get("tx_ref") == reference
            and result.get("currency") == row.currency
            and Decimal(str(result.get("amount"))) == Decimal(row.amount_minor) / 100
        )
    except (InvalidOperation, ValueError, TypeError):
        matches = False
    if not matches:
        raise Problem(
            422,
            "payment_mismatch",
            "The payment details do not match this checkout. Access was not changed.",
        )
    status = result.get("status")
    if status == "success" and row.verified_at is None:
        db.scalar(select(Account).where(Account.id == row.account_id).with_for_update())
        now = utc_now()
        current = db.scalar(
            select(Subscription)
            .where(
                Subscription.account_id == row.account_id,
                Subscription.status == "active",
                Subscription.valid_until > now,
            )
            .order_by(Subscription.valid_until.desc())
            .limit(1)
        )
        # Paid access begins immediately; unused trial time is not added.
        end = comparable_time(current.valid_until) if current else now
        year, month = (
            (end.year + 1, 1) if end.month == 12 else (end.year, end.month + 1)
        )
        row.valid_until = end.replace(
            year=year, month=month, day=min(end.day, monthrange(year, month)[1])
        )
        row.status = "active"
        row.verified_at = now
        row.updated_at = now
        notify_pass(db, row)
        record_event(db, row.account_id, "billing.payment_verified", row.id)
    elif (
        status in {"refunded", "reversed", "chargeback"}
        and row.verified_at
        and row.status != "refunded"
    ):
        row.status = "refunded"
        row.updated_at = utc_now()
        notify_pass(db, row)
        record_event(db, row.account_id, "billing.payment_refunded", row.id)
    elif status in {"failed", "cancelled"} and row.verified_at is None:
        row.status = "failed" if status == "failed" else "cancelled"
        row.updated_at = utc_now()
    db.commit()
    return row


def close_checkout(db, actor, reference):
    row = db.scalar(
        select(Subscription)
        .where(
            Subscription.external_id == reference,
            Subscription.provider == "chapa",
            Subscription.account_id == actor.account.id,
        )
        .with_for_update()
    )
    if row is None:
        raise Problem(404, "checkout_not_found", "Payment not found.")
    if row.verified_at:
        raise Problem(
            409,
            "payment_already_verified",
            "This payment has already been verified. Refresh your pass.",
        )
    if row.status == "pending":
        # This closes an app checkout, not a provider payment or refund. A later
        # verified receipt remains authoritative and will still grant access.
        row.status = "cancelled"
        row.updated_at = utc_now()
        record_event(db, actor.account.id, "billing.checkout_closed", row.id)
        db.commit()
    return row
