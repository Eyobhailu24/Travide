from math import isclose

from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from app.core.problems import Problem
from app.modules.boarding_locations.identity import inferred_location_id
from app.modules.boarding_locations.models import BoardingLocation, RevisionBoardingPoint
from app.modules.transit_routes.models import RouteRevision


def project_approved_points(db: Session, revision: RouteRevision) -> None:
    insert = pg_insert if db.get_bind().dialect.name == "postgresql" else sqlite_insert
    for index, point in enumerate(revision.points):
        if point["kind"] == "waypoint":
            continue
        if requested := point.get("boarding_location_id"):
            location = db.get(BoardingLocation, requested)
            if (not location or location.kind != point["kind"] or location.road_side != point.get("road_side")
                    or not isclose(location.latitude, point["latitude"], rel_tol=0, abs_tol=.00001)
                    or not isclose(location.longitude, point["longitude"], rel_tol=0, abs_tol=.00001)):
                raise Problem(422, "boarding_location_mismatch", "The selected stop must match its saved position, type, and side of the road.")
            location_id = location.id
        else:
            location_id = inferred_location_id(point)
            db.execute(insert(BoardingLocation).values(
                id=location_id, name=point["name"], kind=point["kind"], latitude=point["latitude"],
                longitude=point["longitude"], road_side=point.get("road_side"), landmark=point.get("landmark", ""),
            ).on_conflict_do_nothing(index_elements=["id"]))
        db.add(RevisionBoardingPoint(revision_id=revision.id, point_index=index, location_id=location_id))
