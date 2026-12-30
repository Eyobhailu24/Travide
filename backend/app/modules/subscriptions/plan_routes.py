from app.modules.admin_operations.creation import RequestKey
from typing import Annotated, Literal

from app.api.dependencies import Actor, Db, require_permission
from app.modules.subscriptions.repository import get_plan, plan_page, plan_view
from app.modules.subscriptions.schemas import (
    PlanCommand,
    PlanInput,
    PlanStatus,
    PlanUpdate,
)
from app.modules.subscriptions.services import plans
from fastapi import APIRouter, Depends, Query

router = APIRouter(prefix="/billing", tags=["Pricing plans"])
BillingAdmin = Annotated[
    Actor, Depends(require_permission("staff.enter", "billing.manage"))
]
Page = Annotated[int, Query(ge=1, le=100000)]
Size = Annotated[int, Query(ge=1, le=100)]
Sort = Annotated[
    str, Query(pattern=r"^-?(name|default_minor|status|updated_at|created_at)$")
]


@router.get("/plans")
def published(db: Db, page: Page = 1, page_size: Size = 20):
    return plan_page(
        db, page=page, page_size=page_size, sort="default_minor", public=True
    )


@router.get("/admin/plans")
def listing(
    db: Db,
    _actor: BillingAdmin,
    page: Page = 1,
    page_size: Size = 25,
    sort: Sort = "-updated_at",
    q: Annotated[str, Query(max_length=120)] = "",
    status: PlanStatus | None = None,
):
    return plan_page(db, page=page, page_size=page_size, sort=sort, q=q, status=status)


@router.get("/admin/plans/{plan_id}")
def detail(plan_id: str, db: Db, _actor: BillingAdmin):
    return plan_view(get_plan(db, plan_id))


@router.post("/admin/plans", status_code=201)
def create(
    body: PlanInput, db: Db, actor: BillingAdmin, request_key: RequestKey = None
):
    return plan_view(plans.create_plan(db, actor, body, request_key))


@router.patch("/admin/plans/{plan_id}")
def edit(plan_id: str, body: PlanUpdate, db: Db, actor: BillingAdmin):
    return plan_view(plans.edit_plan(db, actor, plan_id, body))


@router.post("/admin/plans/{plan_id}/{action}")
def transition(
    plan_id: str,
    action: Literal["publish", "default"],
    body: PlanCommand,
    db: Db,
    actor: BillingAdmin,
):
    return plan_view(plans.transition_plan(db, actor, plan_id, body.version, action))


@router.delete("/admin/plans/{plan_id}", status_code=204)
def remove(
    plan_id: str, version: Annotated[int, Query(ge=1)], db: Db, actor: BillingAdmin
):
    plans.delete_plan(db, actor, plan_id, version)
