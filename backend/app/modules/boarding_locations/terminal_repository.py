from sqlalchemy import select
from sqlalchemy.orm import aliased

from app.modules.boarding_locations.terminal_models import TerminalListing, TerminalRevision


def latest_approved_terminal():
    revision = aliased(TerminalRevision)
    return (select(revision.id)
            .where(revision.terminal_id == TerminalListing.id, revision.status == "approved")
            .order_by(revision.updated_at.desc(), revision.id.desc()).limit(1)
            .correlate(TerminalListing).scalar_subquery())
