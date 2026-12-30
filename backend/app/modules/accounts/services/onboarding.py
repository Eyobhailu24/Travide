import hashlib
import hmac
import secrets
from datetime import UTC, timedelta
from uuid import uuid4

from app.core.config import settings
from app.core.database import utc_now
from app.core.problems import Problem
from app.integrations.identity_providers.delivery import (
    email_code,
    local_code,
    phone_delivery_configured,
    phone_verification,
)
from app.modules.access.models import AccountRole
from app.modules.accounts.models import Account, AccountSession
from app.modules.accounts.profile_models import AccountProfile, Verification
from app.modules.accounts.services.sessions import passwords
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

LOCAL_VERIFICATION_KEY = secrets.token_urlsafe(32)


def comparable_time(value):
    return value.replace(tzinfo=UTC) if value and value.tzinfo is None else value


def create_account(
    db: Session,
    name: str,
    email: str,
    phone: str | None,
    password: str | None,
    locale: str = "en",
) -> Account:
    account = Account(
        id=str(uuid4()),
        display_name=name,
        email=email.lower(),
        password_hash=passwords.hash(
            password if password else secrets.token_urlsafe(32)
        ),
    )
    db.add(account)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise Problem(
            409,
            "account_exists",
            "An account already uses this email. Sign in to continue.",
        ) from None
    db.add(
        AccountProfile(
            account_id=account.id,
            phone=phone,
            locale=locale,
            trial_started_at=utc_now(),
        )
    )
    db.flush()
    return account


def profile_for(db: Session, account: Account) -> AccountProfile:
    profile = db.get(AccountProfile, account.id)
    if profile is None:
        profile = AccountProfile(account_id=account.id)
        db.add(profile)
        db.flush()
    return profile


def code_digest(account_id: str, channel: str, code: str) -> str:
    key = (settings().verification_secret or LOCAL_VERIFICATION_KEY).encode()
    return hmac.new(
        key, f"{account_id}:{channel}:{code}".encode(), hashlib.sha256
    ).hexdigest()


def send_code(db: Session, account: Account, channel: str, destination: str) -> None:
    now = utc_now()
    previous = db.get(Verification, (account.id, channel))
    if previous and now - comparable_time(previous.sent_at) < timedelta(seconds=60):
        raise Problem(
            429,
            "verification_cooldown",
            "Wait a minute before requesting another code.",
        )
    remote_phone = channel == "phone" and phone_delivery_configured()
    code = f"{secrets.randbelow(1_000_000):06d}"
    values = {
        "destination": destination,
        "digest": None if remote_phone else code_digest(account.id, channel, code),
        "expires_at": now + timedelta(minutes=10),
        "sent_at": now,
        "attempts": 0,
    }
    db.merge(Verification(account_id=account.id, channel=channel, **values))
    db.commit()
    try:
        if remote_phone:
            if not phone_verification(destination):
                raise Problem(
                    503,
                    "verification_unavailable",
                    "Couldn't send a code to that number.",
                )
        elif channel == "phone":
            local_code("phone", destination, code)
        else:
            profile = db.get(AccountProfile, account.id)
            email_code(destination, code, profile.locale if profile else "en")
    except Exception:
        db.execute(
            delete(Verification).where(
                Verification.account_id == account.id,
                Verification.channel == channel,
                Verification.sent_at == now,
            )
        )
        db.commit()
        raise


def consume_code(db: Session, account: Account, channel: str, code: str) -> str:
    challenge = db.scalar(
        select(Verification)
        .where(Verification.account_id == account.id, Verification.channel == channel)
        .with_for_update()
    )
    if (
        not challenge
        or challenge.attempts >= 5
        or comparable_time(challenge.expires_at) <= utc_now()
    ):
        raise Problem(422, "expired_code", "Request a new verification code.")
    matched = (
        hmac.compare_digest(challenge.digest, code_digest(account.id, channel, code))
        if challenge.digest
        else phone_verification(challenge.destination, code)
    )
    if not matched:
        challenge.attempts += 1
        db.commit()
        raise Problem(422, "invalid_code", "The verification code is incorrect.")
    destination = challenge.destination
    db.delete(challenge)
    return destination


def confirm_contact(
    db: Session, account: Account, channel: str, code: str
) -> AccountProfile:
    # Serialize both contact channels and their one-time access/notification changes.
    db.execute(
        update(Account).where(Account.id == account.id).values(active=Account.active)
    )
    destination = consume_code(db, account, channel, code)
    profile = profile_for(db, account)
    now = utc_now()
    if channel == "email":
        account.email = destination
        profile.email_verified_at = now
    else:
        profile.phone = destination
        profile.phone_verified_at = now
    if profile.email_verified_at and profile.phone_verified_at:
        if not profile.trial_started_at:
            # Legacy profiles retain their existing profile creation date.
            profile.trial_started_at = profile.created_at
        from app.modules.notifications.models import NotificationEvent
        from app.modules.notifications.services.events import enqueue_event

        ready_event = db.scalar(
            select(NotificationEvent.id).where(
                NotificationEvent.dedupe_key == f"account.verified:{account.id}"
            )
        )
        if ready_event is None:
            enqueue_event(
                db,
                key=f"account.verified:{account.id}",
                title="Your account is ready",
                title_om="Herregni kee qophaa’eera",
                body_om="Imeelii fi bilbilli kee mirkanaa’aniiru. Paasii fi daandiiwwan ilaaluuf Travide bani.",
                title_am="መለያዎ ዝግጁ ነው",
                body="Your contacts are verified. Open Travide to check your pass and find routes.",
                body_am="ኢሜይልና ስልክዎ ተረጋግጠዋል። ደንበኝነትዎንና መስመሮችን ለማየት ትራቫይድን ይክፈቱ።",
                category="account",
                target_kind="account",
                account_id=account.id,
            )
        if db.get(AccountRole, (account.id, "passenger")) is None:
            db.add(AccountRole(account_id=account.id, role_code="passenger"))
    profile.updated_at = now
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise Problem(
            409,
            "contact_in_use",
            "This contact method is already linked to an account.",
        ) from None
    return profile


def revoke_sessions(db: Session, account: Account) -> None:
    db.execute(delete(AccountSession).where(AccountSession.account_id == account.id))
