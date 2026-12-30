from app.modules.admin_operations.creation import remember_creation
from uuid import uuid4

from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import utc_now
from app.core.geo import distance_m
from app.core.problems import Problem
from app.modules.audit.service import record_event
from app.modules.boarding_locations.models import BoardingLocation
from app.modules.boarding_locations.repository import published_locations
from app.modules.boarding_locations.transfer_models import TransferLink
from app.modules.boarding_locations.transfer_schemas import (
    TransferInput,
    TransferUpdate,
)


def active_transfer(db: Session, link_id: str) -> TransferLink:
    link = db.get(TransferLink, link_id)
    if not link or link.archived_at:
        raise Problem(404, "transfer_not_found", "Transfer link not found.")
    return link


def transfer_view(db: Session, link: TransferLink) -> dict:
    return {
        "id": link.id,
        "available": link.archived_at is None,
        "from_location": db.get(BoardingLocation, link.from_location_id),
        "to_location": db.get(BoardingLocation, link.to_location_id),
        "distance_m": link.distance_m,
        "duration_seconds": link.duration_seconds,
        "instructions": link.instructions,
        "version": link.version,
    }


def validate_connection(
    db: Session, origin: str, destination: str, meters: int
) -> None:
    if origin == destination:
        raise Problem(
            422,
            "same_transfer_location",
            "Passengers already transfer at this location.",
        )
    locations = {
        item.id: item
        for item in db.scalars(
            published_locations().where(BoardingLocation.id.in_((origin, destination)))
        )
    }
    if len(locations) != 2:
        raise Problem(
            422,
            "inactive_transfer_location",
            "Both boarding locations must belong to published routes.",
        )
    start, end = locations[origin], locations[destination]
    straight_line = distance_m(
        (start.latitude, start.longitude), (end.latitude, end.longitude)
    )
    if meters + 10 < straight_line:
        raise Problem(
            422,
            "transfer_distance_too_short",
            "Enter the distance of the verified walking path.",
        )


def create_transfer(
    db: Session, actor_id: str, data: TransferInput, *, request_key=None, actor=None
) -> TransferLink:
    origin, destination = str(data.from_location_id), str(data.to_location_id)
    validate_connection(db, origin, destination, data.distance_m)
    link = TransferLink(
        id=str(uuid4()),
        from_location_id=origin,
        to_location_id=destination,
        verified_by=actor_id,
        distance_m=data.distance_m,
        duration_seconds=data.duration_seconds,
        instructions=data.instructions,
    )
    db.add(link)
    if request_key is not None:
        remember_creation(db, actor, "transfer", request_key, data, link.id)
    record_event(db, actor_id, "transfer.created", link.id)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise Problem(
            409,
            "transfer_already_exists",
            "This direction already has a verified transfer link.",
        ) from None
    return link


def edit_transfer(
    db: Session, actor_id: str, link_id: str, data: TransferUpdate
) -> TransferLink:
    link = active_transfer(db, link_id)
    validate_connection(db, link.from_location_id, link.to_location_id, data.distance_m)
    result = db.execute(
        update(TransferLink)
        .where(
            TransferLink.id == link_id,
            TransferLink.version == data.version,
            TransferLink.archived_at.is_(None),
        )
        .values(
            distance_m=data.distance_m,
            duration_seconds=data.duration_seconds,
            instructions=data.instructions,
            verified_by=actor_id,
            version=data.version + 1,
            updated_at=utc_now(),
        )
    )
    if result.rowcount != 1:
        raise Problem(
            409, "transfer_version_conflict", "Refresh this link before saving changes."
        )
    record_event(db, actor_id, "transfer.updated", link_id)
    db.commit()
    db.refresh(link)
    return link
