from sqlalchemy import func, inspect, select
from sqlalchemy.exc import IntegrityError

from app.core.database import Base
from app.core.problems import Problem
from app.modules.audit.service import record_event


def require_delete(actor):
    if "records.delete" not in actor.permissions:
        raise Problem(
            403, "permission_denied", "Your role does not allow permanent deletion."
        )


def locked_record(db, model, value):
    pk = inspect(model).primary_key[0]
    return db.scalar(
        select(model)
        .where(pk == str(value))
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def check_version(row, version):
    if version is not None and row.version != version:
        raise Problem(
            409, "record_changed", "This record changed. Refresh and try again."
        )


def reference_counts(db, row, ignored=()):
    """Find real incoming foreign keys, including tables added by later features."""
    pk = inspect(type(row)).primary_key[0]
    value = getattr(row, pk.key)
    counts = {}
    for table in Base.metadata.tables.values():
        if table.name in ignored:
            continue
        for column in table.columns:
            if any(fk.column is pk for fk in column.foreign_keys):
                count = db.scalar(
                    select(func.count()).select_from(table).where(column == value)
                )
                if count:
                    counts[table.name.replace("_", " ")] = (
                        counts.get(table.name.replace("_", " "), 0) + count
                    )
    return counts


def block_references(counts):
    if counts:
        summary = "; ".join(
            f"{name}: {count}" for name, count in sorted(counts.items())
        )
        raise Problem(
            409,
            "record_in_use",
            f"Delete blocked. Linked records: {summary}. Remove editable links first; records required for history must remain.",
        )


def commit_deletion(db, actor, row, action):
    pk = inspect(type(row)).primary_key[0]
    record_event(
        db,
        actor.account.id,
        action,
        str(getattr(row, pk.key))[:36],
        target_ref=str(getattr(row, pk.key)),
    )
    db.delete(row)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise Problem(
            409,
            "record_in_use",
            "Delete blocked because another record references this item. Refresh and resolve its links first.",
        ) from None
