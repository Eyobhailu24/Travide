from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, Field

from app.api.dependencies import Actor, Db, require_permission
from app.modules.audit.service import record_event
from app.modules.coverage.repository import coverage_rows
from app.modules.transit_routes.routes.dependencies import Reviewer

router = APIRouter(prefix="/admin/coverage", tags=["Citywide coverage"])
Admin = Annotated[Actor, Depends(require_permission("staff.enter", "access.manage", "routes.review"))]


class CoverageApproval(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    note: str = Field(min_length=10, max_length=800)


@router.get("")
def coverage(db: Db, _actor: Reviewer):
    return {"items": coverage_rows(db)}


@router.post("/sign-off", status_code=201)
def sign_off_coverage(body: CoverageApproval, db: Db, actor: Admin):
    reviewed = coverage_rows(db)
    record_event(db, actor.account.id, "coverage.signed_off", "addis-ababa", note=body.note, coverage=reviewed)
    db.commit()
    return {"items": reviewed}
