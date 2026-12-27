from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.problems import Problem
from app.modules.access.service import effective_permissions
from app.core.config import settings
from app.modules.accounts.models import Account, AccountSession
from app.modules.accounts.services.sessions import digest_token, resolve_session

Db = Annotated[Session, Depends(get_db)]
Credentials = Annotated[HTTPAuthorizationCredentials | None, Depends(HTTPBearer(auto_error=False))]


@dataclass(frozen=True)
class Actor:
    account: Account
    permissions: set[str]
    token: str


def get_actor(db: Db, credentials: Credentials, request: Request) -> Actor:
    if not credentials or len(credentials.credentials) > 128:
        raise Problem(401, "sign_in_required", "Sign in to continue.")
    account = resolve_session(db, credentials.credentials)
    permissions = effective_permissions(db, account.id)
    if settings().app_env == "production" and "staff.enter" in permissions:
        if request.url.path not in {"/api/v1/auth/staff-confirm", "/api/v1/auth/logout"}:
            session = db.get(AccountSession, digest_token(credentials.credentials))
            if session is None or not session.staff_verified:
                raise Problem(403, "staff_confirmation_required", "Verify your staff sign-in by email.")
    return Actor(account, permissions, credentials.credentials)


CurrentActor = Annotated[Actor, Depends(get_actor)]


def require_permission(*permissions: str):
    def check(actor: CurrentActor) -> Actor:
        if not actor.permissions.issuperset(permissions):
            raise Problem(403, "permission_denied", "You don't have permission to do this.")
        return actor
    return check
