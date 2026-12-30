from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.access.models import AccountRole, RolePermission


ROLE_PERMISSIONS = {
    "passenger": {"routes.read"},
    "guider": {"routes.read", "routes.submit"},
    "admin": {
        "routes.read",
        "routes.submit",
        "routes.review",
        "records.delete",
        "staff.enter",
        "access.manage",
        "reviews.manage",
        "billing.manage",
        "ads.manage",
        "appearance.publish",
        "notifications.manage",
    },
}


def effective_permissions(db: Session, account_id: str) -> set[str]:
    query = (
        select(RolePermission.permission_code)
        .join(AccountRole, AccountRole.role_code == RolePermission.role_code)
        .where(AccountRole.account_id == account_id)
    )
    return set(db.scalars(query))
