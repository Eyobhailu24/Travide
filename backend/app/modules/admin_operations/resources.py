from sqlalchemy import delete, func, or_, select

from app.core.problems import Problem
from app.modules.admin_operations.deletion import (
    block_references,
    check_version,
    commit_deletion,
    locked_record,
    reference_counts,
    require_delete,
)
from app.modules.boarding_locations.models import (
    BoardingLocation,
    LocationAlias,
    RevisionBoardingPoint,
)
from app.modules.boarding_locations.terminal_models import (
    TerminalListing,
    TerminalRevision,
)
from app.modules.boarding_locations.transfer_models import TransferLink
from app.modules.reviews.models import Report, Review
from app.modules.transit_routes.models import RouteRevision, TransitRoute
from app.modules.accounts.services.onboarding import comparable_time
from app.modules.notifications.services.events import enqueue_event


def notify_deleted(db, kind, target_id):
    enqueue_event(
        db,
        key=f"{kind}.deleted:{target_id}",
        title="Transport information removed",
        title_am="የመጓጓዣ መረጃ ተወግዷል",
        title_om="Odeeffannoon geejjibaa haqameera",
        body="A published route or terminal was removed. Check current options before travelling.",
        body_am="የታተመ መስመር ወይም መናኸሪያ ተወግዷል። ከመጓዝዎ በፊት ያሉትን አማራጮች ያረጋግጡ።",
        body_om="Daandiin yookaan buufanni maxxanfame haqameera. Imala dura filannoowwan ammaa ilaali.",
        target_kind=kind,
        target_id=target_id,
    )


def feedback_references(db, kind, target_id):
    result = {}
    for model, label in ((Review, "reviews"), (Report, "reports")):
        count = db.scalar(
            select(func.count())
            .select_from(model)
            .where(model.target_kind == kind, model.target_id == target_id)
        )
        if count:
            result[label] = count
    return result


def location_usage(db, location_id, terminal_id=None):
    counts = {}
    for model, condition, label in (
        (
            RevisionBoardingPoint,
            RevisionBoardingPoint.location_id == location_id,
            "route boarding points",
        ),
        (
            TransferLink,
            or_(
                TransferLink.from_location_id == location_id,
                TransferLink.to_location_id == location_id,
            ),
            "walking links",
        ),
        (
            TerminalListing,
            (TerminalListing.location_id == location_id)
            & (TerminalListing.id != terminal_id if terminal_id else True),
            "terminal listings",
        ),
    ):
        count = db.scalar(select(func.count()).select_from(model).where(condition))
        if count:
            counts[label] = count
    return counts | feedback_references(db, "terminal", location_id)


def delete_location(db, actor, location_id, version=None):
    require_delete(actor)
    row = locked_record(db, BoardingLocation, location_id)
    if row is None:
        return
    check_version(row, version)
    block_references(
        reference_counts(db, row, ("boarding_location_aliases",))
        | feedback_references(db, "terminal", row.id)
    )
    db.execute(delete(LocationAlias).where(LocationAlias.location_id == row.id))
    commit_deletion(db, actor, row, "location.deleted")


def delete_transfer(db, actor, link_id, version=None):
    require_delete(actor)
    row = locked_record(db, TransferLink, link_id)
    if row is None:
        return
    check_version(row, version)
    block_references(reference_counts(db, row))
    commit_deletion(db, actor, row, "transfer.deleted")


def delete_route(db, actor, route_id, revision_id=None, version=None):
    require_delete(actor)
    route = locked_record(db, TransitRoute, route_id)
    if route is None:
        return
    revisions = list(
        db.scalars(
            select(RouteRevision)
            .where(RouteRevision.route_id == route.id)
            .order_by(RouteRevision.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    )
    if revisions and (not revision_id or version is None):
        raise Problem(
            422,
            "version_required",
            "Refresh the latest route revision before deleting it.",
        )
    if revision_id:
        selected = next((row for row in revisions if row.id == str(revision_id)), None)
        if selected is None:
            raise Problem(
                409, "record_changed", "This route changed. Refresh before deleting it."
            )
        check_version(selected, version)
        if selected is not max(
            revisions, key=lambda item: (comparable_time(item.created_at), item.id)
        ):
            raise Problem(
                409,
                "record_changed",
                "A newer route revision exists. Review it before deleting this route.",
            )
    counts = reference_counts(db, route, ("route_revisions",)) | feedback_references(
        db, "route", route.id
    )
    for row in revisions:
        counts.update(
            reference_counts(db, row, ("transit_routes", "revision_boarding_points"))
        )
    block_references(counts)
    published = bool(route.published_revision_id and route.archived_at is None)
    route.published_revision_id = None
    db.flush()
    if published:
        notify_deleted(db, "route", route.id)
    ids = [row.id for row in revisions]
    db.execute(
        delete(RevisionBoardingPoint).where(RevisionBoardingPoint.revision_id.in_(ids))
    )
    for row in revisions:
        db.delete(row)
    db.flush()
    commit_deletion(db, actor, route, "route.deleted")


def delete_terminal(db, actor, terminal_id, revision_id=None, version=None):
    require_delete(actor)
    row = locked_record(db, TerminalListing, terminal_id)
    if row is None:
        return
    if row.location_id:
        # Lock the shared location while checking its consumers.
        locked_record(db, BoardingLocation, row.location_id)
        block_references(location_usage(db, row.location_id, row.id))
    children = list(
        db.scalars(
            select(TerminalRevision)
            .where(TerminalRevision.terminal_id == row.id)
            .order_by(TerminalRevision.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    )
    if children and (not revision_id or version is None):
        raise Problem(
            422,
            "version_required",
            "Refresh the latest terminal revision before deleting it.",
        )
    if revision_id:
        selected = next(
            (child for child in children if child.id == str(revision_id)), None
        )
        if selected is None:
            raise Problem(
                409,
                "record_changed",
                "This terminal changed. Refresh before deleting it.",
            )
        check_version(selected, version)
        if selected is not max(
            children, key=lambda item: (comparable_time(item.created_at), item.id)
        ):
            raise Problem(
                409,
                "record_changed",
                "A newer terminal revision exists. Review it before deleting this terminal.",
            )
    block_references(reference_counts(db, row, ("terminal_revisions",)))
    for child in children:
        block_references(reference_counts(db, child))
        db.delete(child)
    db.flush()
    if row.location_id and row.archived_at is None:
        notify_deleted(db, "terminal", row.location_id)
    commit_deletion(db, actor, row, "terminal.deleted")
