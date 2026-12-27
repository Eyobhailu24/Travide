from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, ConfigDict
from starlette.concurrency import run_in_threadpool

from app.api.dependencies import Actor, CurrentActor, Db, require_permission
from app.core.problems import Problem
from app.integrations.r2.storage import read_photo
from app.modules.media.models import TerminalPhoto
from app.modules.media.services.photos import MAX_PHOTO_BYTES, create_photo

router = APIRouter(prefix="/terminal-photos", tags=["Terminal photos"])
Submitter = Annotated[Actor, Depends(require_permission("routes.submit"))]


class PhotoView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    size_bytes: int


@router.post("", status_code=201, response_model=PhotoView, openapi_extra={
    "requestBody": {"required": True, "content": {kind: {"schema": {"type": "string", "format": "binary"}}
                                                   for kind in ("image/jpeg", "image/png", "image/webp")}},
})
async def upload_photo(request: Request, db: Db, actor: Submitter):
    if request.headers.get("content-type", "").split(";", 1)[0] not in {"image/jpeg", "image/png", "image/webp"}:
        raise Problem(415, "unsupported_photo_type", "Use a JPEG, PNG, or WebP photo.")
    data = bytearray()
    async for chunk in request.stream():
        if len(data) + len(chunk) > MAX_PHOTO_BYTES:
            raise Problem(413, "photo_too_large", "Use a photo no larger than 3 MB.")
        data.extend(chunk)
    return await run_in_threadpool(create_photo, db, actor.account.id, bytes(data))


@router.get("/{photo_id}", response_class=Response)
def preview_photo(photo_id: UUID, db: Db, actor: CurrentActor):
    photo = db.get(TerminalPhoto, str(photo_id))
    if not photo or (photo.owner_id != actor.account.id and "routes.review" not in actor.permissions):
        raise Problem(404, "photo_not_found", "Photo not found.")
    return Response(read_photo(photo.storage_key), media_type="image/jpeg", headers={
        "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    })
