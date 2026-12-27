from typing import Annotated
from fastapi import APIRouter, Depends, Query
from app.api.dependencies import CurrentActor, Db, require_permission
from app.core.problems import Problem
from app.modules.admin_tables.schemas import TableQuery
from app.modules.admin_tables.repository import table_spec, read_table

router = APIRouter(
    prefix="/admin/tables",
    tags=["Admin tables"],
    dependencies=[Depends(require_permission("staff.enter"))],
)


@router.get("/{resource}")
def list_table(
    resource: str, query: Annotated[TableQuery, Query()], db: Db, actor: CurrentActor
):
    spec = table_spec(resource)
    if spec.permission not in actor.permissions:
        raise Problem(
            403, "permission_denied", "You don't have permission to view this table."
        )
    return read_table(db, resource, spec, query)
