from app.modules.admin_operations.deletion import (
    locked_record,
    check_version,
    require_delete,
    block_references,
    reference_counts,
    commit_deletion,
)
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select

from app.api.dependencies import Actor, Db, require_permission
from app.core.database import utc_now
from app.core.pagination import PageQuery, SortOrder, paginate
from app.core.problems import Problem
from app.modules.audit.service import record_event
from app.modules.boarding_locations.models import BoardingLocation
from app.modules.boarding_locations.repository import published_locations
from app.modules.reviews.models import Report, Review
from app.modules.transit_routes.models import TransitRoute
from app.modules.transit_routes.repository import get_public_revision
from app.modules.transit_routes.routes.dependencies import PageCursor, PageLimit, Reader

router = APIRouter(tags=["Reviews and reports"])
Moderator = Annotated[
    Actor, Depends(require_permission("staff.enter", "reviews.manage"))
]
Guider = Annotated[Actor, Depends(require_permission("routes.submit"))]
Target = Literal["route", "terminal"]


class Rating(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    rating: int = Field(ge=1, le=5)
    note: str = Field(max_length=1000)


class ReviewInput(Rating):
    target_kind: Target
    target_id: UUID


class ReportInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    target_kind: Literal["route", "terminal", "review"]
    target_id: UUID
    reason: str = Field(min_length=3, max_length=600)


class Resolution(BaseModel):
    resolution: str = Field(min_length=3, max_length=600)
    version: int | None = Field(default=None, ge=1)


def verify_target(db, kind, target, *, lock=False):
    if kind == "route":
        if lock and locked_record(db, TransitRoute, target) is None:
            raise Problem(404, "route_not_found", "Route not found.")
        get_public_revision(db, target)
    elif kind == "terminal":
        if lock and locked_record(db, BoardingLocation, target) is None:
            raise Problem(404, "terminal_not_found", "Published terminal not found.")
        if not db.scalar(
            published_locations().where(
                BoardingLocation.id == target, BoardingLocation.kind == "terminal"
            )
        ):
            raise Problem(404, "terminal_not_found", "Published terminal not found.")
    else:
        row = locked_record(db, Review, target) if lock else db.get(Review, target)
        if not row or row.status != "published":
            raise Problem(404, "review_not_found", "Published review not found.")


def review_view(row, actor):
    return {
        "id": row.id,
        "target_kind": row.target_kind,
        "target_id": row.target_id,
        "rating": row.rating,
        "note": row.note,
        "status": row.status,
        "updated_at": row.updated_at,
        "is_mine": row.account_id == actor.account.id,
    }


@router.get("/reviews")
def list_reviews(
    target_kind: Target,
    target_id: UUID,
    db: Db,
    actor: Reader,
    limit: PageLimit = 25,
    cursor: PageCursor = None,
    sort: SortOrder = "-updated_at",
):
    target = str(target_id)
    verify_target(db, target_kind, target)
    statement = select(Review).where(
        Review.target_kind == target_kind,
        Review.target_id == target,
        Review.status == "published",
    )
    rows, next_cursor, has_more = paginate(
        db,
        statement,
        Review,
        PageQuery(limit, cursor, sort, f"reviews:{target_kind}:{target}"),
    )
    return {
        "items": [review_view(row, actor) for row in rows],
        "next_cursor": next_cursor,
        "has_more": has_more,
    }


@router.post("/reviews", status_code=201)
def add_review(body: ReviewInput, db: Db, actor: Reader):
    target = str(body.target_id)
    verify_target(db, body.target_kind, target, lock=True)
    row = db.scalar(
        select(Review)
        .where(
            Review.account_id == actor.account.id,
            Review.target_kind == body.target_kind,
            Review.target_id == target,
        )
        .with_for_update()
    )
    if row and row.status != "withdrawn":
        raise Problem(409, "review_exists", "Edit your existing review instead.")
    if not row:
        row = Review(
            id=str(uuid4()),
            account_id=actor.account.id,
            target_kind=body.target_kind,
            target_id=target,
        )
        db.add(row)
    row.rating, row.note, row.status, row.updated_at = (
        body.rating,
        body.note,
        "published",
        utc_now(),
    )
    db.commit()
    return review_view(row, actor)


def owned_review(db, actor, review_id):
    row = db.get(Review, str(review_id))
    if not row or row.account_id != actor.account.id or row.status != "published":
        raise Problem(404, "review_not_found", "Review not found.")
    return row


@router.patch("/reviews/{review_id}")
def edit_review(review_id: UUID, body: Rating, db: Db, actor: Reader):
    row = owned_review(db, actor, review_id)
    row.rating, row.note, row.updated_at = body.rating, body.note, utc_now()
    db.commit()
    return review_view(row, actor)


@router.delete("/reviews/{review_id}", status_code=204)
def withdraw_review(review_id: UUID, db: Db, actor: Reader):
    row = owned_review(db, actor, review_id)
    row.status, row.updated_at = "withdrawn", utc_now()
    db.commit()


@router.post("/reports", status_code=201)
def report_issue(body: ReportInput, db: Db, actor: Reader):
    verify_target(db, body.target_kind, str(body.target_id), lock=True)
    row = Report(
        id=str(uuid4()),
        account_id=actor.account.id,
        target_kind=body.target_kind,
        target_id=str(body.target_id),
        reason=body.reason,
    )
    db.add(row)
    db.commit()
    return {"id": row.id, "status": row.status}


@router.get("/admin/reports")
def report_queue(
    db: Db,
    _actor: Moderator,
    limit: PageLimit = 25,
    cursor: PageCursor = None,
    sort: SortOrder = "-updated_at",
    status: Literal["open", "resolved", "recheck"] = "open",
):
    rows, next_cursor, has_more = paginate(
        db,
        select(Report).where(Report.status == status),
        Report,
        PageQuery(limit, cursor, sort, f"reports:{status}"),
    )
    return {"items": rows, "next_cursor": next_cursor, "has_more": has_more}


@router.get("/guider/rechecks")
def guider_rechecks(
    db: Db,
    _actor: Guider,
    limit: PageLimit = 25,
    cursor: PageCursor = None,
    sort: SortOrder = "-updated_at",
):
    rows, next_cursor, has_more = paginate(
        db,
        select(Report).where(
            Report.status == "recheck", Report.target_kind.in_(("route", "terminal"))
        ),
        Report,
        PageQuery(limit, cursor, sort, "guider_rechecks"),
    )
    return {
        "items": [
            {
                "id": row.id,
                "target_kind": row.target_kind,
                "target_id": row.target_id,
                "note": row.resolution,
            }
            for row in rows
        ],
        "next_cursor": next_cursor,
        "has_more": has_more,
    }


@router.post("/admin/reports/{report_id}/{action}")
def resolve_report(
    report_id: UUID,
    action: Literal["resolve", "recheck", "hide-review"],
    body: Resolution,
    db: Db,
    actor: Moderator,
):
    row = locked_record(db, Report, report_id)
    if not row:
        raise Problem(404, "report_not_found", "Report not found.")
    check_version(row, body.version)
    if action == "hide-review":
        review = db.get(Review, row.target_id) if row.target_kind == "review" else None
        if not review:
            raise Problem(
                422, "not_a_review_report", "This report isn't about a review."
            )
        review.status, review.updated_at = "hidden", utc_now()
    row.status, row.resolution, row.updated_at = (
        "recheck" if action == "recheck" else "resolved",
        body.resolution,
        utc_now(),
    )
    record_event(db, actor.account.id, f"report.{action}", row.id)
    db.commit()
    return row


@router.delete("/admin/reports/{report_id}", status_code=204)
def delete_report(
    report_id: UUID,
    db: Db,
    actor: Moderator,
    version: Annotated[int | None, Query(ge=1)] = None,
):
    require_delete(actor)
    row = locked_record(db, Report, report_id)
    if row is None:
        return
    check_version(row, version)
    block_references(reference_counts(db, row))
    commit_deletion(db, actor, row, "report.deleted")


@router.get("/admin/reports/{report_id}")
def read_report(report_id: UUID, db: Db, _actor: Moderator):
    row = db.get(Report, str(report_id))
    if row is None:
        raise Problem(404, "report_not_found", "Report not found.")
    return row
