import base64
import hashlib
import secrets
from datetime import timedelta
from typing import Literal
from urllib.parse import urlencode

from app.api.dependencies import Credentials, Db
from app.core.config import settings
from app.core.database import utc_now
from app.core.problems import Problem
from app.integrations.identity_providers.social import (
    SUPPORTED_PROVIDERS,
    SocialProvider,
    authorization_url,
    identity_from_code,
)
from app.modules.access.service import effective_permissions
from app.modules.accounts.models import Account
from app.modules.accounts.profile_models import SocialAttempt, SocialIdentity
from app.modules.accounts.routes.profile import Email, Phone, account_view
from app.modules.accounts.schemas import LoginResponse
from app.modules.accounts.services.onboarding import (
    comparable_time,
    create_account,
)
from app.modules.accounts.services.sessions import (
    digest_token,
    issue_session,
    resolve_session,
)
from fastapi import APIRouter, Request
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from starlette.concurrency import run_in_threadpool

router = APIRouter(prefix="/social", tags=["Social sign-in"])
ProviderName = SocialProvider


class SocialStart(BaseModel):
    surface: Literal["mobile", "web"]
    challenge: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")


class SocialProof(BaseModel):
    handoff: str = Field(min_length=20, max_length=100)
    verifier: str = Field(min_length=30, max_length=128)
    email: Email | None = None
    phone: Phone | None = None
    display_name: str | None = Field(default=None, min_length=2, max_length=120)
    locale: Literal["en", "am", "om"] = "en"


def challenge_for(value: str) -> str:
    return (
        base64.urlsafe_b64encode(hashlib.sha256(value.encode()).digest())
        .decode()
        .rstrip("=")
    )


@router.post("/{provider}/start")
def start(provider: ProviderName, body: SocialStart, db: Db, credentials: Credentials):
    account_id = (
        resolve_session(db, credentials.credentials).id if credentials else None
    )
    if account_id and "staff.enter" in effective_permissions(db, account_id):
        raise Problem(
            403,
            "staff_social_link_unavailable",
            "Staff accounts use password and email verification.",
        )
    state, verifier, nonce = (secrets.token_urlsafe(32) for _ in range(3))
    url = authorization_url(provider, state, nonce, challenge_for(verifier))
    db.execute(delete(SocialAttempt).where(SocialAttempt.expires_at <= utc_now()))
    db.add(
        SocialAttempt(
            id=digest_token(state),
            provider=provider,
            surface=body.surface,
            verifier=verifier,
            challenge=body.challenge,
            nonce=nonce,
            account_id=account_id,
            expires_at=utc_now() + timedelta(minutes=10),
        )
    )
    db.commit()
    return {"url": url}


def finalize_callback(db, provider, code, state):
    if not state or not code or len(state) > 128 or len(code) > 4096:
        raise Problem(
            422, "provider_sign_in_failed", "Sign-in was cancelled or expired."
        )
    attempt = db.scalar(
        select(SocialAttempt)
        .where(SocialAttempt.id == digest_token(state))
        .with_for_update()
    )
    if (
        not attempt
        or attempt.provider != provider
        or attempt.handoff
        or comparable_time(attempt.expires_at) <= utc_now()
    ):
        raise Problem(422, "provider_sign_in_failed", "This sign-in attempt expired.")
    subject, email, name = identity_from_code(
        provider, code, attempt.nonce, attempt.verifier
    )
    handoff = secrets.token_urlsafe(32)
    attempt.handoff = digest_token(handoff)
    attempt.subject, attempt.email, attempt.name = subject, email, name
    attempt.expires_at = utc_now() + timedelta(minutes=5)
    db.commit()
    destination = (
        "travide://social"
        if attempt.surface == "mobile"
        else settings().website_origin.rstrip("/") + "/ride/auth"
    )
    return RedirectResponse(
        f"{destination}?{urlencode({'handoff': handoff})}", status_code=303
    )


@router.api_route(
    "/{provider}/callback", methods=["GET", "POST"], include_in_schema=False
)
async def callback(provider: ProviderName, request: Request, db: Db):
    values = await request.form() if request.method == "POST" else request.query_params
    return await run_in_threadpool(
        finalize_callback, db, provider, values.get("code"), values.get("state")
    )


@router.post("/exchange")
def exchange(body: SocialProof, db: Db):
    attempt = db.scalar(
        select(SocialAttempt)
        .where(SocialAttempt.handoff == digest_token(body.handoff))
        .with_for_update()
    )
    if (
        not attempt
        or attempt.provider not in SUPPORTED_PROVIDERS
        or not attempt.subject
        or comparable_time(attempt.expires_at) <= utc_now()
        or not secrets.compare_digest(attempt.challenge, challenge_for(body.verifier))
    ):
        raise Problem(
            422,
            "invalid_social_exchange",
            "This sign-in attempt has expired. Start again.",
        )
    identity = db.get(SocialIdentity, (attempt.provider, attempt.subject))
    if identity and attempt.account_id and identity.account_id != attempt.account_id:
        raise Problem(
            409, "identity_in_use", "This sign-in is already linked to another account."
        )
    account_id = identity.account_id if identity else attempt.account_id
    if account_id:
        account = db.get(Account, account_id)
        if not account or not account.active:
            raise Problem(403, "inactive_account", "This account is unavailable.")
    elif body.email and body.phone and body.display_name:
        account = create_account(
            db, body.display_name.strip(), body.email, body.phone, None, body.locale
        )
    else:
        return {
            "verification_required": True,
            "email": attempt.email,
            "display_name": attempt.name,
        }
    if not identity:
        db.add(
            SocialIdentity(
                provider=attempt.provider,
                subject=attempt.subject,
                account_id=account.id,
            )
        )
    db.delete(attempt)
    token = issue_session(db, account.id)
    if "staff.enter" in effective_permissions(db, account.id):
        from app.modules.accounts.models import AccountSession

        db.delete(db.get(AccountSession, digest_token(token)))
        db.commit()
        raise Problem(
            403,
            "staff_social_sign_in_unavailable",
            "Staff accounts use password and email verification.",
        )
    return LoginResponse(access_token=token, account=account_view(db, account))
