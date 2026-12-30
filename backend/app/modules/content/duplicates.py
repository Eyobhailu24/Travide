from sqlalchemy import select

from app.modules.admin_operations.deletion import reference_counts
from app.modules.audit.models import AuditEvent
from app.modules.content.models import AppearancePreset
from app.modules.content.repository import active


def appearance_duplicate_report(db):
    """Identify copies made by the old restore action; never purge by name."""
    current = db.scalar(active(AppearancePreset).limit(1))
    entries = []
    for event in db.scalars(
        select(AuditEvent)
        .where(AuditEvent.action == "appearance.restored")
        .order_by(AuditEvent.created_at, AuditEvent.id)
    ):
        row = db.get(AppearancePreset, event.target_id)
        if row is None:
            continue
        source_id = event.details.get("previous_id")
        source = db.get(AppearancePreset, source_id) if source_id else None
        linked = reference_counts(db, row)
        entries.append(
            {
                "id": row.id,
                "source_id": source_id,
                "label": row.label,
                "status": row.status,
                "version": row.version,
                "active": bool(current and current.id == row.id),
                "linked_records": linked,
                "matches_source": bool(
                    source
                    and source.label == row.label
                    and source.palette == row.palette
                    and source.effect == row.effect
                ),
                "can_delete": not linked and not (current and current.id == row.id),
            }
        )
    return entries
