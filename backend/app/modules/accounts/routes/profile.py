import secrets
from typing import Annotated, Literal

from app.api.dependencies import CurrentActor, Db
from app.core.database import utc_now
from app.core.problems import Problem
from app.modules.access.models import AccountRole
from app.modules.access.service import effective_permissions
from app.modules.accounts.models import Account
from app.modules.accounts.profile_models import SocialIdentity, Verification
from app.modules.accounts.schemas import AccountView, LoginResponse
from app.modules.accounts.services.onboarding import (
    confirm_contact,
    consume_code,
    create_account,
    profile_for,
    revoke_sessions,
    send_code,
)
from app.modules.accounts.services.sessions import issue_session, passwords
from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import delete, select

router = APIRouter(prefix="/accounts", tags=["Accounts"])
Email = Annotated[str, Field(pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$", max_length=254)]
Phone = Annotated[str, Field(pattern=r"^\+[1-9][0-9]{7,14}$")]
Password = Annotated[str, Field(min_length=10, max_length=256)]
Code = Annotated[str, Field(pattern=r"^[0-9]{6}$")]


class SignupInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    display_name: str = Field(min_length=2, max_length=120)
    email: Email
    phone: Phone
    password: Password
    locale: Literal["en", "am", "om"] = "en"

    @field_validator("email", "display_name", "phone", mode="before")
    @classmethod
    def trim_identity(cls, value):
        return value.strip() if isinstance(value, str) else value


class ProfileEdit(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    display_name: str = Field(min_length=2, max_length=120)
    locale: Literal["en", "am", "om"]


class ContactInput(BaseModel):
    channel: Literal["email", "phone"]
    email: Email | None = None
    phone: Phone | None = None


class ContactProof(BaseModel):
    channel: Literal["email", "phone"]
    code: Code


class PasswordRequest(BaseModel):
    email: Email


class PasswordReset(PasswordRequest):
    code: Code
    password: Password


class PasswordChange(BaseModel):
    # Existing credentials can predate the current new-password length policy.
    current_password: str = Field(min_length=1, max_length=256)
    password: Password


def account_view(db, account):
    from app.modules.accounts.profile_models import AccountProfile

    profile = db.get(AccountProfile, account.id)
    return AccountView(
        id=account.id,
        email=account.email,
        display_name=account.display_name,
        permissions=sorted(effective_permissions(db, account.id)),
        locale=profile.locale if profile else "en",
    )


def profile_view(db, account):
    profile = profile_for(db, account)
    return account_view(db, account).model_dump() | {
        "phone": profile.phone,
        "locale": profile.locale,
        "email_verified": bool(profile.email_verified_at),
        "phone_verified": bool(profile.phone_verified_at),
        "trial_started_at": profile.trial_started_at,
    }


@router.post("", status_code=201, response_model=LoginResponse)
def signup(body: SignupInput, db: Db):
    account = create_account(
        db, body.display_name, body.email, body.phone, body.password, body.locale
    )
    token = issue_session(db, account.id)
    return LoginResponse(access_token=token, account=account_view(db, account))


@router.get("/me")
def get_profile(db: Db, actor: CurrentActor):
    return profile_view(db, actor.account)


@router.patch("/me")
def edit_profile(body: ProfileEdit, db: Db, actor: CurrentActor):
    profile = profile_for(db, actor.account)
    actor.account.display_name = body.display_name
    profile.locale = body.locale
    profile.updated_at = utc_now()
    db.commit()
    return profile_view(db, actor.account)


@router.post("/me/contact-codes", status_code=204)
def request_contact(body: ContactInput, db: Db, actor: CurrentActor):
    profile = profile_for(db, actor.account)
    target = (
        (body.email or actor.account.email).lower()
        if body.channel == "email"
        else (body.phone or profile.phone)
    )
    if not target:
        raise Problem(
            422, "phone_required", "Enter a phone number with its country code."
        )
    send_code(db, actor.account, body.channel, target)


@router.post("/me/verify-contact")
def verify_contact(body: ContactProof, db: Db, actor: CurrentActor):
    confirm_contact(db, actor.account, body.channel, body.code)
    return profile_view(db, actor.account)


@router.post("/password-reset-codes", status_code=204)
def request_reset(body: PasswordRequest, db: Db):
    account = db.scalar(
        select(Account).where(
            Account.email == body.email.lower(), Account.active.is_(True)
        )
    )
    if account:
        try:
            send_code(db, account, "password_reset", account.email)
        except Problem:
            pass  # Do not disclose whether the account exists or mail delivery was attempted.


@router.post("/password-reset", status_code=204)
def reset_password(body: PasswordReset, db: Db):
    account = db.scalar(
        select(Account).where(
            Account.email == body.email.lower(), Account.active.is_(True)
        )
    )
    if not account:
        raise Problem(422, "invalid_reset", "The reset code is invalid or expired.")
    consume_code(db, account, "password_reset", body.code)
    account.password_hash = passwords.hash(body.password)
    revoke_sessions(db, account)
    db.commit()


@router.post("/me/password", status_code=204)
def change_password(body: PasswordChange, db: Db, actor: CurrentActor):
    if not passwords.verify(body.current_password, actor.account.password_hash):
        raise Problem(403, "invalid_password", "The current password is incorrect.")
    actor.account.password_hash = passwords.hash(body.password)
    revoke_sessions(db, actor.account)
    db.commit()


@router.delete("/me", status_code=204)
def delete_account(db: Db, actor: CurrentActor):
    if "staff.enter" in actor.permissions:
        raise Problem(
            409, "staff_account", "Remove staff access before deleting this account."
        )
    account = actor.account
    profile = profile_for(db, account)
    account.active = False
    account.email = f"deleted-{account.id}@travide.invalid"
    account.display_name = "Deleted account"
    account.password_hash = passwords.hash(secrets.token_urlsafe(32))
    profile.phone = None
    profile.email_verified_at = None
    profile.phone_verified_at = None
    profile.deleted_at = utc_now()
    revoke_sessions(db, account)
    for model in (AccountRole, SocialIdentity, Verification):
        db.execute(delete(model).where(model.account_id == account.id))
    db.commit()
