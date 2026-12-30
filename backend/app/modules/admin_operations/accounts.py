from sqlalchemy import delete

from app.modules.access.models import AccountRole
from app.modules.accounts.models import Account, AccountSession
from app.modules.accounts.profile_models import (
    AccountProfile,
    SocialAttempt,
    SocialIdentity,
    Verification,
)
from app.modules.admin_operations.deletion import (
    block_references,
    check_version,
    commit_deletion,
    locked_record,
    reference_counts,
    require_delete,
)
from app.modules.admin_operations.models import AdminCreateRequest
from app.modules.notifications.models import NotificationPreference, PushDevice


def delete_unused_account(db, actor, account_id, version, guard_target, preserve_admin):
    require_delete(actor)
    row = locked_record(db, Account, account_id)
    if row is None:
        return
    guard_target(db, actor, row)
    preserve_admin(db, row)
    check_version(row, version)
    children = (
        AccountRole,
        AccountSession,
        AccountProfile,
        Verification,
        SocialIdentity,
        SocialAttempt,
        NotificationPreference,
        PushDevice,
        AdminCreateRequest,
    )
    block_references(
        reference_counts(db, row, tuple(model.__tablename__ for model in children))
    )
    # These are credentials/preferences, not business or delivery history.
    for model in children:
        column = model.actor_id if model is AdminCreateRequest else model.account_id
        db.execute(delete(model).where(column == row.id))
    commit_deletion(db, actor, row, "account.deleted")
