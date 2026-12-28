from typing import Annotated

from app.api.dependencies import CurrentActor, Db
from app.integrations.identity_providers.social import SUPPORTED_PROVIDERS
from app.modules.accounts.profile_models import SocialIdentity
from app.modules.accounts.services.session_management import (
    active_sessions,
    revoke_session,
)
from fastapi import APIRouter, Path
from sqlalchemy import select

router = APIRouter(prefix="/accounts/me", tags=["Account sessions"])


@router.get("/sessions")
def sessions(db: Db, actor: CurrentActor):
    return active_sessions(db, actor)


@router.delete("/sessions/{session_id}", status_code=204)
def remove_session(
    session_id: Annotated[str, Path(pattern="^[a-f0-9]{64}$")],
    db: Db,
    actor: CurrentActor,
):
    revoke_session(db, actor, session_id)


@router.get("/identities")
def identities(db: Db, actor: CurrentActor):
    return {
        "items": list(
            db.scalars(
                select(SocialIdentity.provider).where(
                    SocialIdentity.account_id == actor.account.id,
                    SocialIdentity.provider.in_(SUPPORTED_PROVIDERS),
                )
            )
        )
    }
