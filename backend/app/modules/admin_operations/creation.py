import hashlib
import json
from typing import Annotated
from uuid import UUID

from fastapi import Header
from sqlalchemy import select

from app.core.problems import Problem
from app.modules.accounts.models import Account
from app.modules.admin_operations.models import AdminCreateRequest

RequestKey = Annotated[UUID | None, Header(alias="Idempotency-Key")]


def fingerprint(body):
    values = body.model_dump(mode="python") if hasattr(body, "model_dump") else body
    return hashlib.sha256(
        json.dumps(
            canonical(values), sort_keys=True, separators=(",", ":"), default=str
        ).encode()
    ).hexdigest()


def canonical(value):
    if isinstance(value, dict):
        return {key: canonical(item) for key, item in value.items()}
    if isinstance(value, (set, frozenset)):
        return sorted(
            (canonical(item) for item in value),
            key=lambda item: json.dumps(item, sort_keys=True, default=str),
        )
    if isinstance(value, (list, tuple)):
        return [canonical(item) for item in value]
    return value


def replay_creation(db, actor, resource, key, body, model):
    if key is None:
        return None
    # Serializes same-actor creates before checking/storing the receipt.
    db.scalar(select(Account).where(Account.id == actor.account.id).with_for_update())
    receipt = db.get(AdminCreateRequest, (actor.account.id, resource, str(key)))
    if receipt is None:
        return None
    if receipt.fingerprint != fingerprint(body):
        raise Problem(
            409,
            "request_key_reused",
            "This request changed. Reopen the form to start a new operation.",
        )
    row = db.get(model, receipt.target_id)
    if row is None:
        raise Problem(
            409,
            "created_record_deleted",
            "The original record was deleted. Reopen the form to create another.",
        )
    return row


def remember_creation(db, actor, resource, key, body, target_id):
    if key is not None:
        db.add(
            AdminCreateRequest(
                actor_id=actor.account.id,
                resource=resource,
                request_key=str(key),
                fingerprint=fingerprint(body),
                target_id=str(target_id),
            )
        )
