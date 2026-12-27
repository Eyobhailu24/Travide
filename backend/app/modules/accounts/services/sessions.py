import hashlib
import secrets
from datetime import timedelta

from pwdlib import PasswordHash
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import utc_now
from app.core.problems import Problem
from app.modules.accounts.models import Account, AccountSession

passwords = PasswordHash.recommended()
DUMMY_HASH = passwords.hash(secrets.token_urlsafe(32))


def digest_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def sign_in(db: Session, email: str, password: str) -> tuple[Account, str]:
    account = db.scalar(select(Account).where(Account.email == email.strip().lower()))
    matches = passwords.verify(password, account.password_hash if account else DUMMY_HASH)
    if not matches or not account or not account.active:
        raise Problem(401, "invalid_credentials", "Email or password is incorrect.")
    return account, issue_session(db, account.id)


def issue_session(db: Session, account_id: str) -> str:
    token = secrets.token_urlsafe(32)
    db.add(AccountSession(token_digest=digest_token(token), account_id=account_id,
                          expires_at=utc_now() + timedelta(hours=settings().session_hours)))
    db.commit()
    return token


def resolve_session(db: Session, token: str) -> Account:
    statement = (select(Account).join(AccountSession, Account.id == AccountSession.account_id)
                 .where(AccountSession.token_digest == digest_token(token),
                        AccountSession.expires_at > utc_now(), Account.active.is_(True)))
    account = db.scalar(statement)
    if account is None:
        raise Problem(401, "sign_in_required", "Sign in to continue.")
    return account
