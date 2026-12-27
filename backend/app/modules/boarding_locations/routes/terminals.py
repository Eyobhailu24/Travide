from typing import Literal
from uuid import UUID, uuid4

from app.api.dependencies import Db
from app.core.database import utc_now
from app.core.pagination import PageQuery, SortOrder, paginate
from app.core.problems import Problem
from app.modules.audit.service import record_event
from app.modules.boarding_locations.identity import inferred_location_id
from app.modules.boarding_locations.models import BoardingLocation
from app.modules.boarding_locations.schemas import Coordinates
from app.modules.boarding_locations.terminal_models import (
    TerminalListing,
    TerminalRevision,
)
from app.modules.boarding_locations.terminal_repository import latest_approved_terminal
from app.modules.media.models import TerminalPhoto
from app.modules.notifications.services.events import enqueue_event
from app.modules.transit_routes.routes.dependencies import (
    Archiver,
    PageCursor,
    PageLimit,
    Reviewer,
    Submitter,
)
from app.modules.transit_routes.schemas import ReviewInput, VersionInput
from fastapi import APIRouter
from pydantic import ConfigDict, Field
from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.exc import IntegrityError

router = APIRouter(tags=["Standalone terminal submissions"])
EDITABLE = ("draft", "changes_requested")


class TerminalDraft(Coordinates):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    name: str = Field(min_length=2, max_length=120)
    landmark: str = Field(max_length=200)
    subcity: str = Field(min_length=2, max_length=80)
    photo_id: UUID


class TerminalEdit(TerminalDraft):
    version: int = Field(ge=1)


def terminal_record(db, terminal_id):
    listing = db.get(TerminalListing, str(terminal_id))
    if not listing or listing.archived_at:
        raise Problem(404, "terminal_not_found", "Terminal not found.")
    return listing


def revision_record(db, revision_id):
    revision = db.get(TerminalRevision, str(revision_id))
    if not revision:
        raise Problem(
            404, "terminal_revision_not_found", "Terminal revision not found."
        )
    return revision, terminal_record(db, revision.terminal_id)


def validate_photo(db, actor, photo_id, keep=None):
    if keep and str(photo_id) == keep:
        return
    photo = db.get(TerminalPhoto, str(photo_id))
    if not photo or photo.owner_id != actor.account.id:
        raise Problem(422, "invalid_photo", "Upload a photo from your account first.")


def create_revision(db, actor, listing, draft):
    values = draft.model_dump(mode="json")
    row = TerminalRevision(id=str(uuid4()), terminal_id=listing.id, **values)
    db.add(row)
    record_event(db, actor.account.id, "terminal.draft_created", row.id)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise Problem(
            409,
            "terminal_open_revision",
            "Finish the existing terminal submission first.",
        ) from None
    return row


def change_revision(db, row, version, eligible, **values):
    result = db.execute(
        update(TerminalRevision)
        .where(
            TerminalRevision.id == row.id,
            TerminalRevision.version == version,
            TerminalRevision.status.in_(eligible),
        )
        .values(version=version + 1, updated_at=utc_now(), **values)
    )
    if result.rowcount != 1:
        raise Problem(
            409, "revision_conflict", "Refresh the terminal submission and try again."
        )


@router.post("/terminals", status_code=201)
def create_terminal(body: TerminalDraft, db: Db, actor: Submitter):
    validate_photo(db, actor, body.photo_id)
    listing = TerminalListing(id=str(uuid4()), owner_id=actor.account.id)
    db.add(listing)
    db.flush()
    return create_revision(db, actor, listing, body)


@router.post("/terminals/{terminal_id}/revisions", status_code=201)
def revise_terminal(terminal_id: UUID, body: TerminalDraft, db: Db, actor: Submitter):
    listing = terminal_record(db, terminal_id)
    if (
        listing.owner_id != actor.account.id
        and "routes.review" not in actor.permissions
    ):
        raise Problem(403, "permission_denied", "You can't edit this terminal.")
    validate_photo(db, actor, body.photo_id)
    return create_revision(db, actor, listing, body)


@router.get("/terminal-revisions")
def my_revisions(
    db: Db,
    actor: Submitter,
    limit: PageLimit = 25,
    cursor: PageCursor = None,
    sort: SortOrder = "-updated_at",
):
    statement = (
        select(TerminalRevision)
        .join(TerminalListing)
        .where(
            TerminalListing.owner_id == actor.account.id,
            TerminalListing.archived_at.is_(None),
        )
    )
    rows, next_cursor, more = paginate(
        db,
        statement,
        TerminalRevision,
        PageQuery(limit, cursor, sort, f"terminal:{actor.account.id}"),
    )
    return {"items": rows, "next_cursor": next_cursor, "has_more": more}


@router.get("/terminal-revisions/{revision_id}")
def get_revision_for_guider(revision_id: UUID, db: Db, actor: Submitter):
    revision, terminal = revision_record(db, revision_id)
    if (
        terminal.owner_id != actor.account.id
        and "routes.review" not in actor.permissions
    ):
        raise Problem(
            404, "terminal_revision_not_found", "Terminal revision not found."
        )
    return revision


@router.patch("/terminal-revisions/{revision_id}")
def edit_revision(revision_id: UUID, body: TerminalEdit, db: Db, actor: Submitter):
    row = get_revision_for_guider(revision_id, db, actor)
    validate_photo(db, actor, body.photo_id, row.photo_id)
    change_revision(
        db,
        row,
        body.version,
        EDITABLE,
        **body.model_dump(mode="json", exclude={"version"}),
    )
    db.commit()
    db.refresh(row)
    return row


@router.post("/terminal-revisions/{revision_id}/submit")
def submit_revision(revision_id: UUID, body: VersionInput, db: Db, actor: Submitter):
    row = get_revision_for_guider(revision_id, db, actor)
    change_revision(db, row, body.version, EDITABLE, status="pending")
    record_event(db, actor.account.id, "terminal.submitted", row.id)
    db.commit()
    db.refresh(row)
    return row


@router.delete("/terminal-revisions/{revision_id}", status_code=204)
def discard_draft(revision_id: UUID, version: int, db: Db, actor: Submitter):
    row = get_revision_for_guider(revision_id, db, actor)
    change_revision(db, row, version, EDITABLE, status="discarded")
    record_event(db, actor.account.id, "terminal.draft_discarded", row.id)
    db.commit()


@router.get("/admin/terminal-revisions")
def review_queue(
    db: Db,
    _actor: Reviewer,
    limit: PageLimit = 25,
    cursor: PageCursor = None,
    sort: SortOrder = "-updated_at",
    status: Literal["pending", "approved", "changes_requested"] = "pending",
):
    statement = (
        select(TerminalRevision)
        .join(TerminalListing)
        .where(TerminalRevision.status == status, TerminalListing.archived_at.is_(None))
    )
    if status == "approved":
        statement = statement.where(TerminalRevision.id == latest_approved_terminal())
    rows, next_cursor, more = paginate(
        db,
        statement,
        TerminalRevision,
        PageQuery(limit, cursor, sort, f"terminal_review:{status}"),
    )
    return {"items": rows, "next_cursor": next_cursor, "has_more": more}


@router.post("/admin/terminal-revisions/{revision_id}/approve")
def approve_terminal(revision_id: UUID, body: VersionInput, db: Db, actor: Reviewer):
    row, listing = revision_record(db, revision_id)
    change_revision(db, row, body.version, ("pending",), status="approved")
    point = {
        "kind": "terminal",
        "name": row.name,
        "latitude": row.latitude,
        "longitude": row.longitude,
        "landmark": row.landmark,
    }
    location_id = inferred_location_id(point)
    insert = pg_insert if db.get_bind().dialect.name == "postgresql" else sqlite_insert
    db.execute(
        insert(BoardingLocation)
        .values(id=location_id, **point)
        .on_conflict_do_nothing(index_elements=["id"])
    )
    updated = db.execute(
        update(TerminalListing)
        .where(TerminalListing.id == listing.id, TerminalListing.archived_at.is_(None))
        .values(location_id=location_id)
    )
    if updated.rowcount != 1:
        raise Problem(
            409, "terminal_archived", "The terminal was archived during review."
        )
    enqueue_event(
        db,
        key=f"terminal.approved:{row.id}",
        title="Terminal updated",
        title_om="Buufanni haaromfameera",
        body_om=f"{row.name}: haaromsi mirkanaa’e jira. Imala dura iddoo itti yaabbattu ilaali.",
        title_am="ተርሚናል ተዘምኗል",
        body=f"{row.name} has an approved update. View its boarding location before travelling.",
        body_am=f"{row.name} የተረጋገጠ ዝማኔ አለው። ከመጓዝዎ በፊት መሳፈሪያውን ይመልከቱ።",
        target_kind="terminal",
        target_id=location_id,
    )
    record_event(
        db, actor.account.id, "terminal.approved", row.id, location_id=location_id
    )
    db.commit()
    return {"terminal_id": listing.id, "location_id": location_id, "status": "approved"}


@router.post("/admin/terminal-revisions/{revision_id}/request-changes")
def return_terminal(revision_id: UUID, body: ReviewInput, db: Db, actor: Reviewer):
    row, _ = revision_record(db, revision_id)
    change_revision(
        db,
        row,
        body.version,
        ("pending",),
        status="changes_requested",
        review_note=body.note,
    )
    record_event(db, actor.account.id, "terminal.changes_requested", row.id)
    db.commit()
    db.refresh(row)
    return row


@router.delete("/admin/terminals/{terminal_id}", status_code=204)
def archive_terminal(terminal_id: UUID, db: Db, actor: Archiver):
    row = terminal_record(db, terminal_id)
    row.archived_at = utc_now()
    if row.location_id:
        enqueue_event(
            db,
            key=f"terminal.archived:{row.id}",
            title="Terminal unavailable",
            title_om="Buufanni hin argamu",
            body_om="Buufanni tokko tajaajila keessaa baafameera. Imala dura iddoo yaabbannoo mirkaneessi.",
            title_am="ተርሚናሉ አይገኝም",
            body="A terminal has been withdrawn. Check boarding locations before travelling.",
            body_am="ተርሚናል ተሰርዟል። ከመጓዝዎ በፊት መሳፈሪያዎችን ያረጋግጡ።",
            target_kind="terminal",
            target_id=row.location_id,
        )
    record_event(db, actor.account.id, "terminal.archived", row.id)
    db.commit()
