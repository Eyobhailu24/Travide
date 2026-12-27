from datetime import timedelta
from uuid import uuid4

from app.core.config import settings
from app.core.database import utc_now
from app.core.problems import Problem
from app.modules.accounts.profile_models import AccountProfile
from app.modules.accounts.services.onboarding import comparable_time
from app.modules.subscriptions.models import Plan, Subscription
from sqlalchemy import select
from sqlalchemy.orm import Session


def plan_for(db: Session) -> Plan:
    return db.get(Plan, "monthly") or Plan(id="monthly", default_minor=10000)


def access_state(db: Session, actor) -> dict:
    now = utc_now()
    profile = db.get(AccountProfile, actor.account.id)
    if {"routes.submit", "staff.enter"} & actor.permissions:
        return {"state": "staff", "search_allowed": True, "until": None}
    if (
        not profile
        and settings().app_env == "development"
        and actor.account.email.endswith("@travide.example")
    ):
        return {"state": "development", "search_allowed": True, "until": None}
    if not profile or not profile.email_verified_at or not profile.phone_verified_at:
        return {
            "state": "verification_required",
            "search_allowed": False,
            "until": None,
        }
    active = db.scalar(
        select(Subscription)
        .where(
            Subscription.account_id == actor.account.id,
            Subscription.status == "active",
            Subscription.valid_until > now,
        )
        .order_by(Subscription.valid_until.desc())
        .limit(1)
    )
    if active:
        return {
            "state": "active",
            "search_allowed": True,
            "until": comparable_time(active.valid_until),
        }
    trial_end = (
        comparable_time(profile.trial_started_at) + timedelta(days=7)
        if profile.trial_started_at
        else None
    )
    if trial_end and trial_end > now:
        return {"state": "trial", "search_allowed": True, "until": trial_end}
    return {
        "state": "subscription_required",
        "search_allowed": False,
        "until": trial_end,
    }


def require_verified(db: Session, actor) -> AccountProfile:
    profile = db.get(AccountProfile, actor.account.id)
    if not profile or not profile.email_verified_at or not profile.phone_verified_at:
        raise Problem(
            403, "verification_required", "Verify your email and phone to continue."
        )
    return profile


def start_checkout(db: Session, actor, provider: str):
    require_verified(db, actor)
    if access_state(db, actor)["state"] == "active":
        raise Problem(
            409,
            "subscription_already_active",
            "This account already has an active subscription.",
        )
    if provider == "chapa":
        plan = plan_for(db)
        row = Subscription(
            id=str(uuid4()),
            external_id=uuid4().hex,
            account_id=actor.account.id,
            provider=provider,
            amount_minor=plan.default_minor,
            currency="ETB",
            status="pending",
            product="monthly",
        )
        db.add(row)
        db.commit()
        return row


def remember_native(
    db: Session,
    *,
    account_id: str,
    provider: str,
    external_id: str,
    product: str,
    valid_until,
    active: bool,
    checked_at=None,
) -> Subscription:
    statement = select(Subscription).where(
        Subscription.provider == provider, Subscription.external_id == external_id
    )
    timestamp = checked_at or utc_now()
    row = db.scalar(statement.with_for_update())
    if row and row.account_id != account_id:
        raise Problem(
            409, "purchase_linked", "This purchase belongs to another Travide account."
        )
    if row is None:
        from sqlalchemy.dialects.postgresql import insert as pg_insert
        from sqlalchemy.dialects.sqlite import insert as sqlite_insert

        insert = (
            pg_insert if db.get_bind().dialect.name == "postgresql" else sqlite_insert
        )
        db.execute(
            insert(Subscription)
            .values(
                id=str(uuid4()),
                account_id=account_id,
                provider=provider,
                external_id=external_id,
                product=product,
                status="expired",
            )
            .on_conflict_do_nothing(index_elements=["provider", "external_id"])
        )
        row = db.scalar(statement.with_for_update())
        if row.account_id != account_id:
            raise Problem(
                409,
                "purchase_linked",
                "This purchase belongs to another Travide account.",
            )
    if not row.verified_at or comparable_time(row.verified_at) <= timestamp:
        previous_status, previous_until = row.status, row.valid_until
        row.status = "active" if active else "expired"
        row.valid_until = valid_until
        row.verified_at = timestamp
        row.updated_at = utc_now()
        if (
            previous_status != row.status
            or (previous_until and comparable_time(previous_until)) != valid_until
        ):
            from app.modules.notifications.models import NotificationEvent
            from app.modules.notifications.services.events import enqueue_event
            from sqlalchemy import exists

            key = f"subscription:{row.id}:{row.status}:{valid_until.isoformat() if valid_until else 'none'}"
            if not db.scalar(
                select(exists().where(NotificationEvent.dedupe_key == key))
            ):
                enqueue_event(
                    db,
                    key=key,
                    title="Pass status updated",
                    title_om="Haalli paasii haaromfameera",
                    body_om="Haalli maamilummaa kee jijjiirameera. Bal’inaaf Paasii koo bani.",
                    title_am="የደንበኝነት ሁኔታ ተዘምኗል",
                    body="Your subscription status changed. Open My pass for details.",
                    body_am="የደንበኝነትዎ ሁኔታ ተቀይሯል። ዝርዝሩን ለማየት ደንበኝነትዎን ይክፈቱ።",
                    category="account",
                    target_kind="subscription",
                    account_id=account_id,
                )
    db.commit()
    return row
