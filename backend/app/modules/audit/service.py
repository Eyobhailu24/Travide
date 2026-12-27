from uuid import uuid4

from app.modules.audit.models import AuditEvent


def record_event(db, actor_id: str, action: str, target_id: str, **details) -> None:
    db.add(AuditEvent(id=str(uuid4()), actor_id=actor_id, action=action, target_id=target_id, details=details))
