from app.modules.admin_operations.creation import replay_creation, remember_creation
from app.modules.admin_operations.deletion import (
    locked_record,
    check_version,
    reference_counts,
    commit_deletion,
    require_delete,
)
from uuid import uuid4

from app.core.database import utc_now
from app.core.problems import Problem
from app.modules.audit.service import record_event
from app.modules.subscriptions.models import Plan
from app.modules.subscriptions.repository import get_plan
from sqlalchemy import select


def validate_offer(values):
    if (values.get("android_product") and not values.get("android_price_label")) or (
        values.get("ios_product") and not values.get("ios_price_label")
    ):
        raise Problem(
            422,
            "missing_store_price",
            "Record the approved store price before enabling an offer.",
        )


def create_plan(db, actor, body, request_key=None):
    replay = replay_creation(db, actor, "plan", request_key, body, Plan)
    if replay is not None:
        return replay
    values = body.model_dump()
    validate_offer(values)
    row = Plan(id="p_" + uuid4().hex[:18], **values)
    db.add(row)
    remember_creation(db, actor, "plan", request_key, body, row.id)
    record_event(db, actor.account.id, "billing.plan_created", row.id)
    db.commit()
    return row


def edit_plan(db, actor, plan_id, body):
    row = get_plan(db, plan_id, lock=True)
    if row.version != body.version:
        raise Problem(
            409,
            "plan_changed",
            "This plan changed. Refresh and try again.",
        )
    values = body.model_dump(exclude={"version"})
    validate_offer(values)
    for key, value in values.items():
        setattr(row, key, value)
    row.version += 1
    row.updated_at = utc_now()
    record_event(db, actor.account.id, "billing.plan_updated", row.id)
    db.commit()
    return row


def transition_plan(db, actor, plan_id, version, action):
    # Lock the catalog in the same order for concurrent default switches.
    list(
        db.scalars(
            select(Plan)
            .order_by(Plan.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    )
    row = get_plan(db, plan_id)
    if row.version != version:
        raise Problem(409, "plan_changed", "This plan changed. Refresh and try again.")
    if action == "publish" and row.status == "draft":
        row.status = "published"
    elif action == "default" and row.status == "published":
        for old in db.scalars(
            select(Plan).where(Plan.is_default.is_(True), Plan.id != row.id)
        ):
            old.is_default = False
            old.version += 1
            old.updated_at = utc_now()
        db.flush()
        row.is_default = True
    else:
        raise Problem(
            409,
            "invalid_plan_transition",
            "This action is unavailable for the current plan.",
        )
    row.version += 1
    row.updated_at = utc_now()
    record_event(db, actor.account.id, "billing.plan_" + action, row.id)
    db.commit()
    return row


def delete_plan(db, actor, plan_id, version):
    require_delete(actor)
    row = locked_record(db, Plan, plan_id)
    if row is None:
        return
    check_version(row, version)
    if row.is_default:
        raise Problem(
            409,
            "default_plan_required",
            "Choose another default plan before deleting this one.",
        )
    if row.id == "monthly":
        raise Problem(
            409,
            "store_plan_required",
            "The base plan is required for app-store configuration. You can edit it or disable Chapa checkout.",
        )
    if reference_counts(db, row):
        raise Problem(
            409,
            "plan_in_use",
            "This plan has payment history and cannot be deleted. Disable Chapa checkout to stop new purchases.",
        )
    commit_deletion(db, actor, row, "billing.plan_deleted")
