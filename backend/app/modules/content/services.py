from uuid import uuid4

from sqlalchemy import select

from app.core.database import utc_now
from app.core.problems import Problem
from app.modules.accounts.services.onboarding import comparable_time
from app.modules.admin_operations.creation import remember_creation, replay_creation
from app.modules.admin_operations.deletion import (
    block_references,
    check_version,
    commit_deletion,
    locked_record,
    reference_counts,
    require_delete,
)
from app.modules.audit.service import record_event
from app.modules.content.models import AppearancePreset
from app.modules.content.repository import active


def row_from(db, model, row_id):
    row = locked_record(db, model, row_id)
    if row is None:
        raise Problem(404, "content_not_found", "Content not found.")
    return row


def save_content(
    db, actor, model, scope, values, row=None, *, version=None, key=None, body=None
):
    if row is None:
        replay = replay_creation(db, actor, scope, key, body, model)
        if replay is not None:
            return replay
        row = model(id=str(uuid4()), **values)
        db.add(row)
        remember_creation(db, actor, scope, key, body, row.id)
    else:
        if version is None:
            raise Problem(
                422, "version_required", "Refresh this record before saving changes."
            )
        check_version(row, version)
        for field, value in values.items():
            setattr(row, field, value)
        row.updated_at = utc_now()
    record_event(db, actor.account.id, scope + ".saved", row.id)
    db.commit()
    return row


def publish_content(db, actor, model, row_id, version, *, activate=False):
    list(
        db.scalars(
            select(model)
            .order_by(model.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    )
    row = row_from(db, model, row_id)
    check_version(row, version)
    now = utc_now()
    if row.ends_at and comparable_time(row.ends_at) <= now:
        raise Problem(
            409, "content_expired", "Update the end date before publishing this record."
        )
    if row.status == "published" and not activate:
        return row
    row.status, row.published_at, row.updated_at = "published", now, now
    if activate:
        row.starts_at = now
    record_event(
        db,
        actor.account.id,
        "appearance.activated" if activate else "content.published",
        row.id,
    )
    db.commit()
    return row


def delete_content(db, actor, model, row_id, version):
    require_delete(actor)
    if model is AppearancePreset:
        list(
            db.scalars(
                select(model)
                .order_by(model.id)
                .with_for_update()
                .execution_options(populate_existing=True)
            )
        )
    row = locked_record(db, model, row_id)
    if row is None:
        return
    check_version(row, version)
    if model is AppearancePreset and db.scalar(active(model).limit(1)) is row:
        raise Problem(
            409,
            "appearance_in_use",
            "This preset is active. Activate another preset or use default appearance before deleting it.",
        )
    block_references(reference_counts(db, row))
    commit_deletion(
        db,
        actor,
        row,
        "appearance.deleted" if model is AppearancePreset else "ad.deleted",
    )


def reset_appearance(db, actor, expected_active_id, version=None):
    rows = list(
        db.scalars(
            select(AppearancePreset)
            .order_by(AppearancePreset.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    )
    current = db.scalar(active(AppearancePreset).limit(1))
    if (current.id if current else None) != expected_active_id:
        raise Problem(
            409,
            "appearance_changed",
            "The active appearance changed. Refresh before resetting it.",
        )
    if current is not None:
        check_version(current, version)
    changed = 0
    for row in rows:
        if row.status == "published":
            row.status, row.updated_at = "draft", utc_now()
            changed += 1
    if changed:
        record_event(
            db,
            actor.account.id,
            "appearance.defaults_restored",
            "default",
            changed=changed,
        )
        db.commit()
    return {"reset": True}
