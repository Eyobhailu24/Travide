from sqlalchemy import delete, select
from app.core.database import utc_now
from app.core.problems import Problem
from app.modules.accounts.models import AccountSession
from app.modules.accounts.services.sessions import digest_token


def active_sessions(db, actor):
    current = digest_token(actor.token)
    rows = db.scalars(
        select(AccountSession)
        .where(
            AccountSession.account_id == actor.account.id,
            AccountSession.expires_at > utc_now(),
        )
        .order_by(AccountSession.created_at.desc())
        .limit(100)
    )
    return {
        "items": [
            {
                "id": row.token_digest,
                "created_at": row.created_at,
                "expires_at": row.expires_at,
                "current": row.token_digest == current,
            }
            for row in rows
        ]
    }


def revoke_session(db, actor, session_id):
    if session_id == digest_token(actor.token):
        raise Problem(409, "current_session", "Use Sign out to end this session.")
    db.execute(
        delete(AccountSession).where(
            AccountSession.account_id == actor.account.id,
            AccountSession.token_digest == session_id,
        )
    )
    db.commit()
