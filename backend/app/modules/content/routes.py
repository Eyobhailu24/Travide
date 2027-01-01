from typing import Annotated
from datetime import UTC
from uuid import UUID

from app.api.dependencies import Actor, Db, require_permission
from app.core.pagination import PageQuery, SortOrder, paginate
from app.core.problems import Problem
from app.integrations.r2.storage import read_photo
from app.modules.content.models import AppearancePreset, SponsorAd
from app.modules.content.schemas import (
    AdInput,
    ThemeInput,
    ContentCommand,
    ResetAppearance,
    PublicSponsorPage,
)
from app.modules.content.repository import active, public_sponsor_page
from app.modules.content.public_views import sponsor_card
from app.core.database import utc_now
from app.modules.content.services import (
    save_content,
    publish_content,
    delete_content,
    reset_appearance,
    row_from,
)
from app.modules.admin_operations.creation import RequestKey
from app.modules.media.models import TerminalPhoto
from app.modules.media.routes.photos import upload_photo
from app.modules.transit_routes.routes.dependencies import PageCursor, PageLimit
from fastapi import APIRouter, Depends, Request, Response, Query
from sqlalchemy import select

router = APIRouter(tags=["Appearance and sponsors"])
AdAdmin = Annotated[Actor, Depends(require_permission("staff.enter", "ads.manage"))]
ThemeAdmin = Annotated[
    Actor, Depends(require_permission("staff.enter", "appearance.publish"))
]


@router.get("/content/home")
def home_content(db: Db):
    appearance = db.scalar(active(AppearancePreset).limit(1))
    ads = list(db.scalars(active(SponsorAd).limit(3)))
    return {
        "appearance": {"palette": appearance.palette, "effect": appearance.effect}
        if appearance
        else None,
        "ads": [sponsor_card(ad) for ad in ads],
    }


@router.get("/content/sponsor-ads", response_model=PublicSponsorPage)
def public_ads(
    db: Db,
    limit: Annotated[int, Query(ge=1, le=12)] = 6,
    cursor: PageCursor = None,
):
    rows, next_cursor, has_more = public_sponsor_page(db, limit, cursor)
    return {
        "items": [sponsor_card(row) for row in rows],
        "next_cursor": next_cursor,
        "has_more": has_more,
    }


@router.get("/content/sponsor-ads/{ad_id}/photo", response_class=Response)
def ad_photo(ad_id: UUID, request: Request, db: Db):
    ad = db.scalar(active(SponsorAd).where(SponsorAd.id == str(ad_id)))
    photo = db.get(TerminalPhoto, ad.photo_id) if ad and ad.photo_id else None
    if not photo:
        raise Problem(404, "photo_not_found", "Photo not found.")
    age = 60
    if ad.ends_at:
        end = ad.ends_at if ad.ends_at.tzinfo else ad.ends_at.replace(tzinfo=UTC)
        age = min(age, max(0, int((end - utc_now()).total_seconds())))
    headers = {
        "X-Content-Type-Options": "nosniff",
        "ETag": f'"sponsor-{ad.id}-{photo.id}"',
        "Cache-Control": f"public, max-age={age}",
    }
    if request.headers.get("if-none-match") == headers["ETag"]:
        return Response(status_code=304, headers=headers)
    return Response(
        read_photo(photo.storage_key),
        media_type="image/jpeg",
        headers=headers,
    )


@router.post("/admin/sponsor-photos", status_code=201)
async def sponsor_photo(request: Request, db: Db, actor: AdAdmin):
    photo = await upload_photo(request, db, actor)
    return {"id": photo.id, "size_bytes": photo.size_bytes}


def collection(db, model, limit, cursor, sort, scope):
    rows, next_cursor, has_more = paginate(
        db, select(model), model, PageQuery(limit, cursor, sort, scope)
    )
    return {"items": rows, "next_cursor": next_cursor, "has_more": has_more}


def ad_values(db, actor, body, row=None):
    photo_id = str(body.photo_id) if body.photo_id else None
    if photo_id and (not row or row.photo_id != photo_id):
        photo = db.get(TerminalPhoto, photo_id)
        if not photo or photo.owner_id != actor.account.id:
            raise Problem(
                422,
                "invalid_sponsor_photo",
                "Choose a photo uploaded from your staff account.",
            )
    return body.model_dump(exclude={"photo_id", "version"}) | {"photo_id": photo_id}


@router.get("/admin/sponsor-ads")
def ads(
    db: Db,
    _actor: AdAdmin,
    limit: PageLimit = 25,
    cursor: PageCursor = None,
    sort: SortOrder = "-updated_at",
):
    return collection(db, SponsorAd, limit, cursor, sort, "ads")


@router.get("/admin/sponsor-ads/{row_id}")
def get_ad(row_id: UUID, db: Db, _actor: AdAdmin):
    return row_from(db, SponsorAd, row_id)


@router.post("/admin/sponsor-ads", status_code=201)
def add_ad(body: AdInput, db: Db, actor: AdAdmin, request_key: RequestKey = None):
    return save_content(
        db,
        actor,
        SponsorAd,
        "ad",
        ad_values(db, actor, body),
        key=request_key,
        body=body,
    )


@router.patch("/admin/sponsor-ads/{row_id}")
def update_ad(row_id: UUID, body: AdInput, db: Db, actor: AdAdmin):
    row = row_from(db, SponsorAd, row_id)
    return save_content(
        db,
        actor,
        SponsorAd,
        "ad",
        ad_values(db, actor, body, row),
        row,
        version=body.version,
    )


@router.post("/admin/sponsor-ads/{row_id}/publish")
def publish_ad(row_id: UUID, body: ContentCommand, db: Db, actor: AdAdmin):
    return publish_content(db, actor, SponsorAd, row_id, body.version)


@router.delete("/admin/sponsor-ads/{row_id}", status_code=204)
def remove_ad(
    row_id: UUID,
    db: Db,
    actor: AdAdmin,
    version: Annotated[int | None, Query(ge=1)] = None,
):
    delete_content(db, actor, SponsorAd, row_id, version)


@router.get("/admin/appearance")
def themes(
    db: Db,
    _actor: ThemeAdmin,
    limit: PageLimit = 25,
    cursor: PageCursor = None,
    sort: SortOrder = "-updated_at",
):
    return collection(db, AppearancePreset, limit, cursor, sort, "themes")


@router.get("/admin/appearance/current")
def current_theme(db: Db, _actor: ThemeAdmin):
    row = db.scalar(active(AppearancePreset).limit(1))
    return {"id": row.id if row else None, "version": row.version if row else None}


@router.get("/admin/appearance/{row_id}")
def get_theme(row_id: UUID, db: Db, _actor: ThemeAdmin):
    return row_from(db, AppearancePreset, row_id)


def theme_values(body):
    return body.model_dump(exclude={"light_primary", "dark_primary", "version"}) | {
        "palette": {
            "light_primary": body.light_primary,
            "dark_primary": body.dark_primary,
        }
    }


@router.post("/admin/appearance", status_code=201)
def add_theme(
    body: ThemeInput, db: Db, actor: ThemeAdmin, request_key: RequestKey = None
):
    return save_content(
        db,
        actor,
        AppearancePreset,
        "appearance",
        theme_values(body),
        key=request_key,
        body=body,
    )


@router.patch("/admin/appearance/{row_id}")
def edit_theme(row_id: UUID, body: ThemeInput, db: Db, actor: ThemeAdmin):
    return save_content(
        db,
        actor,
        AppearancePreset,
        "appearance",
        theme_values(body),
        row_from(db, AppearancePreset, row_id),
        version=body.version,
    )


@router.post("/admin/appearance/{row_id}/publish")
def publish_theme(row_id: UUID, body: ContentCommand, db: Db, actor: ThemeAdmin):
    return publish_content(db, actor, AppearancePreset, row_id, body.version)


@router.post("/admin/appearance/{row_id}/activate")
def activate_theme(row_id: UUID, body: ContentCommand, db: Db, actor: ThemeAdmin):
    return publish_content(
        db, actor, AppearancePreset, row_id, body.version, activate=True
    )


@router.post("/admin/appearance/reset")
def reset_theme(body: ResetAppearance, db: Db, actor: ThemeAdmin):
    return reset_appearance(
        db, actor, str(body.active_id) if body.active_id else None, body.version
    )


@router.delete("/admin/appearance/{row_id}", status_code=204)
def remove_theme(
    row_id: UUID,
    db: Db,
    actor: ThemeAdmin,
    version: Annotated[int | None, Query(ge=1)] = None,
):
    delete_content(db, actor, AppearancePreset, row_id, version)
