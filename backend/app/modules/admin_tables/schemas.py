from typing import Annotated
from fastapi import Query
from pydantic import BaseModel


class TableQuery(BaseModel):
    page: Annotated[int, Query(ge=1, le=100000)] = 1
    page_size: Annotated[int, Query(ge=1, le=100)] = 25
    sort: Annotated[str, Query(max_length=50)] = ""
    q: Annotated[str, Query(max_length=120)] = ""
    status: Annotated[str, Query(max_length=30)] = ""
    mode: Annotated[str, Query(pattern="^(bus|minibus)?$")] = ""
