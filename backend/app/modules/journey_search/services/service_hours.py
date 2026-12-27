from datetime import datetime
from zoneinfo import ZoneInfo

from app.modules.journey_search.schemas import Availability
from app.modules.transit_routes.schemas import ServiceWindow

ADDIS_ZONE = ZoneInfo("Africa/Addis_Ababa")
WEEK = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")


def reported_availability(windows: list[ServiceWindow], departure: datetime) -> Availability:
    if not windows:
        return "hours_unknown"
    local = departure.astimezone(ADDIS_ZONE)
    day = WEEK[local.weekday()]
    previous = WEEK[(local.weekday() - 1) % 7]
    moment = local.time()
    for window in windows:
        if window.closes > window.opens:
            active = day in window.days and window.opens <= moment < window.closes
        else:
            active = (day in window.days and moment >= window.opens) or (previous in window.days and moment < window.closes)
        if active:
            return "within_reported_hours"
    return "outside_reported_hours"
