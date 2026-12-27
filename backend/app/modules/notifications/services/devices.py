from uuid import uuid4

from app.core.database import utc_now
from app.core.problems import Problem
from app.modules.accounts.services.sessions import digest_token
from app.modules.notifications.models import NotificationPreference, PushDevice
from sqlalchemy import func, select


def register_device(db, actor, body):
    installation = str(body.installation_id)
    row = db.scalar(
        select(PushDevice)
        .where(PushDevice.installation_id == installation)
        .with_for_update()
    )
    token_row = db.scalar(
        select(PushDevice).where(PushDevice.token == body.token).with_for_update()
    )
    if token_row and token_row is not row:
        # A provider can rotate tokens or reuse them after reinstalling.
        if row:
            row.active = False
            row.installation_id = str(uuid4())
            db.flush()
        row = token_row
        row.installation_id = installation
    if row is None:
        count = db.scalar(
            select(func.count())
            .select_from(PushDevice)
            .where(
                PushDevice.account_id == actor.account.id, PushDevice.active.is_(True)
            )
        )
        if count >= 10:
            raise Problem(
                409, "device_limit", "Remove an old device before registering another."
            )
        row = PushDevice(id=str(uuid4()), installation_id=installation)
        db.add(row)
    row.account_id = actor.account.id
    row.session_digest = digest_token(actor.token)
    row.token = body.token
    row.platform = body.platform
    row.active = True
    row.updated_at = utc_now()
    db.commit()
    return {"id": row.id}


def remove_device(db, actor, device_id):
    row = db.get(PushDevice, str(device_id))
    if (
        row
        and row.account_id == actor.account.id
        and row.session_digest == digest_token(actor.token)
    ):
        row.active = False
    db.commit()


def preferences(db, account_id):
    row = db.get(NotificationPreference, account_id)
    return {
        key: getattr(row, key) if row else True
        for key in (
            "routes",
            "announcements",
            "account",
            "email_routes",
            "email_announcements",
            "email_account",
        )
    }


def save_preferences(db, actor, body):
    row = db.get(NotificationPreference, actor.account.id)
    if row is None:
        row = NotificationPreference(account_id=actor.account.id)
        db.add(row)
    for key, value in body.model_dump(exclude_unset=True).items():
        setattr(row, key, value)
    db.commit()
    return preferences(db, actor.account.id)
