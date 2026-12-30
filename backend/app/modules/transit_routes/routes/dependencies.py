from typing import Annotated

from fastapi import Depends, Query

from app.api.dependencies import Actor, CurrentActor, Db, require_permission
from app.core.problems import Problem
from app.modules.subscriptions.service import access_state

Submitter = Annotated[Actor, Depends(require_permission("routes.submit"))]


def passenger_reader(db: Db, actor: CurrentActor) -> Actor:
    access = access_state(db, actor)
    if not access["search_allowed"]:
        raise Problem(
            403,
            access["state"],
            "Verify your email and phone."
            if access["state"] == "verification_required"
            else "Subscribe to continue.",
        )
    if "routes.read" not in actor.permissions:
        raise Problem(
            403, "permission_denied", "You don't have access to transport information."
        )
    return actor


Reader = Annotated[Actor, Depends(passenger_reader)]
Reviewer = Annotated[Actor, Depends(require_permission("staff.enter", "routes.review"))]
Deleter = Annotated[
    Actor, Depends(require_permission("staff.enter", "routes.review", "records.delete"))
]
PageLimit = Annotated[int, Query(ge=1, le=100)]
PageCursor = Annotated[str | None, Query(max_length=1400)]
SearchTerm = Annotated[str | None, Query(max_length=120)]
