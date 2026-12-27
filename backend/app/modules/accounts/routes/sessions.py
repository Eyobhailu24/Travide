from collections import OrderedDict, deque
from time import monotonic

from fastapi import APIRouter, Request, Response
from sqlalchemy import delete

from app.api.dependencies import CurrentActor, Db
from app.core.config import settings
from app.core.problems import Problem
from app.modules.access.service import effective_permissions
from app.modules.accounts.models import AccountSession
from app.modules.accounts.profile_models import AccountProfile
from app.modules.accounts.schemas import AccountView, LoginInput, LoginResponse, StaffCode
from app.modules.accounts.services.onboarding import consume_code, send_code
from app.modules.accounts.services.sessions import digest_token, sign_in

router = APIRouter(prefix="/auth", tags=["Sessions"])
recent_attempts: OrderedDict[str, deque[float]] = OrderedDict()


@router.post("/login", response_model=LoginResponse)
async def login(body: LoginInput, request: Request, response: Response, db: Db):
    from starlette.concurrency import run_in_threadpool

    address = request.client.host if request.client else "unknown"
    key = address + ":" + body.email.strip().lower()
    now = monotonic()
    attempts = recent_attempts.setdefault(key, deque())
    recent_attempts.move_to_end(key)
    if len(recent_attempts) > 10_000:
        recent_attempts.popitem(last=False)
    while attempts and attempts[0] < now - 60:
        attempts.popleft()
    if len(attempts) >= 8:
        raise Problem(429, "too_many_attempts", "Try again in a minute.")
    attempts.append(now)
    account, token = await run_in_threadpool(sign_in, db, body.email, body.password)
    permissions = await run_in_threadpool(effective_permissions, db, account.id)
    confirm = settings().app_env == "production" and "staff.enter" in permissions
    if confirm:
        await run_in_threadpool(send_code, db, account, "staff_login", account.email)
    profile = await run_in_threadpool(db.get, AccountProfile, account.id)
    response.headers["Cache-Control"] = "no-store"
    return LoginResponse(access_token=token, staff_confirmation_required=confirm, account=AccountView(
        id=account.id, email=account.email, display_name=account.display_name, permissions=sorted(permissions), locale=profile.locale if profile else "en",
    ))


@router.post("/staff-confirm", status_code=204)
def staff_confirmation(body: StaffCode, db: Db, actor: CurrentActor):
    if "staff.enter" not in actor.permissions:
        raise Problem(403, "permission_denied", "Staff access is required.")
    consume_code(db, actor.account, "staff_login", body.code)
    db.get(AccountSession, digest_token(actor.token)).staff_verified = True
    db.commit()


@router.get("/me", response_model=AccountView)
def me(db: Db, actor: CurrentActor):
    account = actor.account
    profile = db.get(AccountProfile, account.id)
    return AccountView(id=account.id, email=account.email, display_name=account.display_name,
                       permissions=sorted(actor.permissions), locale=profile.locale if profile else "en")


@router.post("/logout", status_code=204)
def logout(db: Db, actor: CurrentActor):
    db.execute(delete(AccountSession).where(AccountSession.token_digest == digest_token(actor.token)))
    db.commit()
