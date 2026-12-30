from app.modules.admin_operations.creation import (
    RequestKey,
    replay_creation,
    remember_creation,
)
from app.modules.admin_operations.deletion import (
    locked_record,
    check_version,
    require_delete,
    reference_counts,
    block_references,
    commit_deletion,
)
from app.modules.admin_operations.accounts import delete_unused_account
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import delete, select

from app.api.dependencies import Actor, Db, require_permission
from app.core.database import utc_now
from app.core.pagination import PageQuery, SortOrder, paginate
from app.core.problems import Problem
from app.modules.access.admin_models import RoleTemplate
from app.modules.access.models import AccountRole, Permission, Role, RolePermission
from app.modules.access.service import ROLE_PERMISSIONS
from app.modules.accounts.models import Account
from app.modules.accounts.profile_models import AccountProfile
from app.modules.accounts.services.onboarding import revoke_sessions
from app.modules.audit.models import AuditEvent
from app.modules.audit.service import record_event
from app.modules.transit_routes.routes.dependencies import (
    PageCursor,
    PageLimit,
    SearchTerm,
)

router = APIRouter(prefix="/admin", tags=["Administration"])
Admin = Annotated[Actor, Depends(require_permission("staff.enter", "access.manage"))]


class RoleSet(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    version: int | None = Field(default=None, ge=1)
    label: str = Field(min_length=2, max_length=120)
    permissions: set[str] = Field(max_length=50)


class NewRole(RoleSet):
    code: str = Field(pattern=r"^[a-z][a-z0-9-]{1,63}$")


class AccountStatus(BaseModel):
    active: bool
    version: int | None = Field(default=None, ge=1)


def permission_check(db, actor, requested):
    allowed = set(
        db.scalars(select(Permission.code).where(Permission.code.in_(requested)))
    )
    if not requested <= allowed or not requested <= actor.permissions:
        raise Problem(
            403,
            "permission_not_delegable",
            "You can only assign existing permissions you hold.",
        )


def role_view(db, row):
    return {
        "code": row.code,
        "version": row.version,
        "label": row.label,
        "built_in": row.code in ROLE_PERMISSIONS,
        "permissions": sorted(
            db.scalars(
                select(RolePermission.permission_code).where(
                    RolePermission.role_code == row.code
                )
            )
        ),
    }


def assign_permissions(db, row, permissions):
    db.execute(delete(RolePermission).where(RolePermission.role_code == row.code))
    db.add_all(
        RolePermission(role_code=row.code, permission_code=permission)
        for permission in permissions
    )


@router.get("/permissions")
def list_permissions(db: Db, _actor: Admin):
    return {
        "items": list(db.scalars(select(Permission.code).order_by(Permission.code)))
    }


@router.get("/roles")
def list_roles(
    db: Db,
    _actor: Admin,
    limit: PageLimit = 25,
    cursor: Annotated[str | None, Query(max_length=64)] = None,
):
    statement = select(Role).order_by(Role.code).limit(limit + 1)
    if cursor:
        statement = statement.where(Role.code > cursor)
    rows = list(db.scalars(statement))
    more = len(rows) > limit
    return {
        "items": [role_view(db, role) for role in rows[:limit]],
        "has_more": more,
        "next_cursor": rows[limit - 1].code if more else None,
    }


@router.post("/roles", status_code=201)
def create_role(body: NewRole, db: Db, actor: Admin, request_key: RequestKey = None):
    replay = replay_creation(db, actor, "role", request_key, body, Role)
    if replay is not None:
        return role_view(db, replay)
    permission_check(db, actor, body.permissions)
    if db.get(Role, body.code):
        raise Problem(409, "role_exists", "This role code already exists.")
    row = Role(code=body.code, label=body.label)
    db.add(row)
    db.flush()
    assign_permissions(db, row, body.permissions)
    remember_creation(db, actor, "role", request_key, body, row.code)
    record_event(db, actor.account.id, "role.created", row.code[:36])
    db.commit()
    return role_view(db, row)


def find_role(db, code):
    row = locked_record(db, Role, code)
    if not row:
        raise Problem(404, "role_not_found", "Role not found.")
    return row


@router.get("/roles/{code}")
def read_role(code: str, db: Db, _actor: Admin):
    return role_view(db, find_role(db, code))


def editable_role(db, actor, code):
    row = find_role(db, code)
    if code in ROLE_PERMISSIONS:
        raise Problem(409, "built_in_role", "Built-in roles are fixed.")
    permission_check(db, actor, set(role_view(db, row)["permissions"]))
    return row


@router.patch("/roles/{code}")
def edit_role(code: str, body: RoleSet, db: Db, actor: Admin):
    row = editable_role(db, actor, code)
    check_version(row, body.version)
    permission_check(db, actor, body.permissions)
    row.label = body.label
    row.version += 1
    assign_permissions(db, row, body.permissions)
    record_event(db, actor.account.id, "role.updated", code[:36])
    db.commit()
    return role_view(db, row)


@router.delete("/roles/{code}", status_code=204)
def remove_role(
    code: str, db: Db, actor: Admin, version: Annotated[int | None, Query(ge=1)] = None
):
    require_delete(actor)
    if locked_record(db, Role, code) is None:
        return
    row = editable_role(db, actor, code)
    check_version(row, version)
    block_references(reference_counts(db, row, ("role_permissions",)))
    commit_deletion(db, actor, row, "role.deleted")


@router.get("/role-templates")
def templates(
    db: Db,
    _actor: Admin,
    limit: PageLimit = 25,
    cursor: PageCursor = None,
    sort: SortOrder = "-updated_at",
):
    rows, next_cursor, has_more = paginate(
        db,
        select(RoleTemplate),
        RoleTemplate,
        PageQuery(limit, cursor, sort, "templates"),
    )
    return {"items": rows, "next_cursor": next_cursor, "has_more": has_more}


@router.post("/role-templates", status_code=201)
def add_template(body: RoleSet, db: Db, actor: Admin, request_key: RequestKey = None):
    replay = replay_creation(db, actor, "template", request_key, body, RoleTemplate)
    if replay is not None:
        return replay
    permission_check(db, actor, body.permissions)
    if db.scalar(select(RoleTemplate.id).where(RoleTemplate.label == body.label)):
        raise Problem(409, "template_exists", "This template name is already in use.")
    row = RoleTemplate(
        id=str(uuid4()), label=body.label, permissions=sorted(body.permissions)
    )
    db.add(row)
    remember_creation(db, actor, "template", request_key, body, row.id)
    record_event(db, actor.account.id, "role_template.created", row.id)
    db.commit()
    return row


@router.get("/role-templates/{template_id}")
def get_template(template_id: UUID, db: Db, _actor: Admin):
    row = locked_record(db, RoleTemplate, template_id)
    if not row:
        raise Problem(404, "template_not_found", "Template not found.")
    return row


@router.patch("/role-templates/{template_id}")
def edit_template(template_id: UUID, body: RoleSet, db: Db, actor: Admin):
    row = get_template(template_id, db, actor)
    check_version(row, body.version)
    permission_check(db, actor, set(row.permissions) | body.permissions)
    if db.scalar(
        select(RoleTemplate.id).where(
            RoleTemplate.label == body.label, RoleTemplate.id != row.id
        )
    ):
        raise Problem(409, "template_exists", "This template name is already in use.")
    row.label, row.permissions, row.updated_at = (
        body.label,
        sorted(body.permissions),
        utc_now(),
    )
    record_event(db, actor.account.id, "role_template.updated", row.id)
    db.commit()
    return row


@router.delete("/role-templates/{template_id}", status_code=204)
def delete_template(
    template_id: UUID,
    db: Db,
    actor: Admin,
    version: Annotated[int | None, Query(ge=1)] = None,
):
    require_delete(actor)
    row = locked_record(db, RoleTemplate, template_id)
    if row is None:
        return
    check_version(row, version)
    permission_check(db, actor, set(row.permissions))
    block_references(reference_counts(db, row))
    commit_deletion(db, actor, row, "role_template.deleted")


def account_view(db, account):
    profile = db.get(AccountProfile, account.id)
    return {
        "id": account.id,
        "version": account.version,
        "display_name": account.display_name,
        "email": account.email,
        "active": account.active,
        "verified": bool(
            profile and profile.email_verified_at and profile.phone_verified_at
        ),
        "roles": sorted(
            db.scalars(
                select(AccountRole.role_code).where(
                    AccountRole.account_id == account.id
                )
            )
        ),
    }


def find_account(db, account_id):
    row = locked_record(db, Account, account_id)
    if not row:
        raise Problem(404, "account_not_found", "Account not found.")
    return row


@router.get("/users")
def users(
    db: Db,
    _actor: Admin,
    limit: PageLimit = 25,
    cursor: Annotated[str | None, Query(max_length=254)] = None,
    q: SearchTerm = None,
    active: bool | None = None,
):
    statement = select(Account).order_by(Account.email).limit(limit + 1)
    if q:
        statement = statement.where(
            Account.email.icontains(q, autoescape=True)
            | Account.display_name.icontains(q, autoescape=True)
        )
    if active is not None:
        statement = statement.where(Account.active == active)
    if cursor:
        statement = statement.where(Account.email > cursor)
    rows = list(db.scalars(statement))
    more = len(rows) > limit
    return {
        "items": [account_view(db, row) for row in rows[:limit]],
        "has_more": more,
        "next_cursor": rows[limit - 1].email if more else None,
    }


@router.get("/users/{account_id}")
def read_account(account_id: UUID, db: Db, _actor: Admin):
    return account_view(db, find_account(db, account_id))


def guard_target(db, actor, account):
    if actor.account.id == account.id:
        raise Problem(
            409, "self_change", "Another administrator must make this change."
        )
    from app.modules.access.service import effective_permissions

    permission_check(db, actor, effective_permissions(db, account.id))


def preserve_admin(db, account):
    db.scalar(select(Role).where(Role.code == "admin").with_for_update())
    if db.get(AccountRole, (account.id, "admin")) and not db.scalar(
        select(Account.id)
        .join(AccountRole, Account.id == AccountRole.account_id)
        .where(
            AccountRole.role_code == "admin",
            Account.active.is_(True),
            Account.id != account.id,
        )
        .limit(1)
    ):
        raise Problem(
            409, "last_administrator", "Keep at least one active administrator."
        )


@router.patch("/users/{account_id}")
def status_change(account_id: UUID, body: AccountStatus, db: Db, actor: Admin):
    account = find_account(db, account_id)
    guard_target(db, actor, account)
    check_version(account, body.version)
    profile = db.get(AccountProfile, account.id)
    if body.active and profile and profile.deleted_at:
        raise Problem(409, "deleted_account", "Deleted accounts can't be restored.")
    if account.active == body.active:
        return account_view(db, account)
    if not body.active:
        preserve_admin(db, account)
        revoke_sessions(db, account)
    account.active = body.active
    record_event(
        db,
        actor.account.id,
        "account.status_changed",
        account.id,
        active=account.active,
    )
    db.commit()
    return account_view(db, account)


@router.put("/users/{account_id}/roles/{code}")
@router.delete("/users/{account_id}/roles/{code}")
def change_assignment(
    account_id: UUID,
    code: str,
    db: Db,
    actor: Admin,
    request: Request,
    version: Annotated[int | None, Query(ge=1)] = None,
):
    account = find_account(db, account_id)
    guard_target(db, actor, account)
    check_version(account, version)
    role = find_role(db, code)
    permission_check(db, actor, set(role_view(db, role)["permissions"]))
    if code == "passenger":
        raise Problem(
            409, "protected_passenger_role", "Verified signup manages passenger access."
        )
    existing = db.get(AccountRole, (account.id, code))
    if request.method == "PUT" and existing is None:
        db.add(AccountRole(account_id=account.id, role_code=code))
        record_event(db, actor.account.id, "role.assigned", account.id, role=code)
    if request.method == "DELETE" and existing is not None:
        if code == "admin":
            preserve_admin(db, account)
        db.delete(existing)
        record_event(db, actor.account.id, "role.revoked", account.id, role=code)
    if (request.method == "PUT" and existing is None) or (
        request.method == "DELETE" and existing is not None
    ):
        account.version += 1
    db.commit()
    return account_view(db, account)


@router.get("/audit-events")
def audit(
    db: Db,
    _actor: Admin,
    limit: PageLimit = 25,
    cursor: PageCursor = None,
    sort: SortOrder = "-created_at",
):
    if sort not in {"created_at", "-created_at"}:
        raise Problem(
            422, "invalid_sort", "Audit events support sorting by creation time."
        )
    rows, next_cursor, has_more = paginate(
        db, select(AuditEvent), AuditEvent, PageQuery(limit, cursor, sort, "audit")
    )
    return {"items": rows, "next_cursor": next_cursor, "has_more": has_more}


@router.delete("/users/{account_id}", status_code=204)
def delete_user(
    account_id: UUID,
    db: Db,
    actor: Admin,
    version: Annotated[int | None, Query(ge=1)] = None,
):
    delete_unused_account(
        db, actor, str(account_id), version, guard_target, preserve_admin
    )
