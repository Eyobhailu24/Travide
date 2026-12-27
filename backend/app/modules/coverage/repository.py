from collections import Counter

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.modules.boarding_locations.models import RevisionBoardingPoint
from app.modules.boarding_locations.terminal_models import TerminalListing, TerminalRevision
from app.modules.boarding_locations.terminal_repository import latest_approved_terminal
from app.modules.transit_routes.models import RouteRevision, TransitRoute

SUBCITIES = ("Addis Ketema", "Akaky Kaliti", "Arada", "Bole", "Gulele", "Kirkos", "Kolfe Keranio",
             "Lemi Kura", "Lideta", "Nifas Silk Lafto", "Yeka")


def subcity_key(value: str) -> str:
    key = " ".join(value.casefold().split())
    return {"akaki kaliti": "akaky kaliti", "kolfe keraniyo": "kolfe keranio"}.get(key, key)


def coverage_rows(db: Session) -> list[dict]:
    approved = select(RouteRevision.subcity, func.count(TransitRoute.id)).join(
        TransitRoute, TransitRoute.published_revision_id == RouteRevision.id
    ).where(TransitRoute.archived_at.is_(None)).group_by(RouteRevision.subcity)
    pending = select(RouteRevision.subcity, func.count(RouteRevision.id)).join(
        TransitRoute, TransitRoute.id == RouteRevision.route_id
    ).where(TransitRoute.archived_at.is_(None), RouteRevision.status == "pending").group_by(RouteRevision.subcity)
    boarding = select(RouteRevision.subcity, RevisionBoardingPoint.location_id).select_from(RouteRevision).join(
        TransitRoute, TransitRoute.published_revision_id == RouteRevision.id
    ).join(RevisionBoardingPoint, RevisionBoardingPoint.revision_id == RouteRevision.id).where(
        TransitRoute.archived_at.is_(None)
    ).distinct()
    terminal_base = select(TerminalRevision.subcity, func.count(TerminalListing.id)).join(
        TerminalListing, TerminalListing.id == TerminalRevision.terminal_id
    ).where(TerminalListing.archived_at.is_(None)).group_by(TerminalRevision.subcity)
    terminals = terminal_base.where(TerminalListing.location_id.is_not(None), TerminalRevision.id == latest_approved_terminal())
    terminal_pending = terminal_base.where(TerminalRevision.status == "pending")

    names = {subcity_key(name): name for name in SUBCITIES}

    def counts(statement) -> Counter:
        result = Counter()
        for name, count in db.execute(statement):
            key = subcity_key(name)
            names.setdefault(key, name)
            result[key] += count
        return result

    published_counts, pending_counts, terminal_counts, terminal_queue = map(counts, (approved, pending, terminals, terminal_pending))
    location_sets: dict[str, set[str]] = {}
    for name, location_id in db.execute(boarding):
        key = subcity_key(name)
        names.setdefault(key, name)
        location_sets.setdefault(key, set()).add(location_id)

    return [{"subcity": name, "published": published_counts[key], "pending": pending_counts[key],
             "boarding_locations": len(location_sets.get(key, ())), "registered_terminals": terminal_counts[key],
             "pending_terminals": terminal_queue[key]}
            for key, name in sorted(names.items(), key=lambda item: item[1])]
