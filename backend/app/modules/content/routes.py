from typing import Annotated, Literal
from urllib.parse import urlparse
from uuid import UUID, uuid4

from app.api.dependencies import Actor, Db, require_permission
from app.core.database import utc_now
from app.core.pagination import PageQuery, SortOrder, paginate
from app.core.problems import Problem
from app.integrations.r2.storage import read_photo
from app.modules.audit.service import record_event
from app.modules.content.models import AppearancePreset, SponsorAd
from app.modules.media.models import TerminalPhoto
from app.modules.media.routes.photos import upload_photo
from app.modules.transit_routes.routes.dependencies import PageCursor, PageLimit
from fastapi import APIRouter, Depends, Request, Response
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import or_, select

router = APIRouter(tags=["Appearance and sponsors"])
AdAdmin = Annotated[Actor, Depends(require_permission("staff.enter", "ads.manage"))]
ThemeAdmin = Annotated[
    Actor, Depends(require_permission("staff.enter", "appearance.publish"))
]
Color = Annotated[str, Field(pattern=r"^#[0-9a-fA-F]{6}$")]


class Schedule(BaseModel):
    starts_at: AwareDatetime | None = None
    ends_at: AwareDatetime | None = None

    @model_validator(mode="after")
    def window(self):
        if self.starts_at and self.ends_at and self.starts_at >= self.ends_at:
            raise ValueError("End time must follow start time.")
        return self


class AdInput(Schedule):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    title: str = Field(min_length=2, max_length=80)
    title_am: str = Field(min_length=2, max_length=80)
    title_om: str | None = Field(default=None, min_length=2, max_length=80)
    destination_url: str | None = Field(default=None, max_length=512)
    photo_id: UUID | None = None

    @model_validator(mode="after")
    def link(self):
        if self.destination_url:
            url = urlparse(self.destination_url)
            if (
                url.scheme != "https"
                or not url.hostname
                or url.username
                or url.password
            ):
                raise ValueError("Use an HTTPS sponsor link.")
        return self


class ThemeInput(Schedule):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    label: str = Field(min_length=2, max_length=80)
    light_primary: Color
    dark_primary: Color
    effect: Literal["none", "snow", "leaves"] = "none"


def active(model):
    now = utc_now()
    return (
        select(model)
        .where(
            model.status == "published",
            or_(model.starts_at.is_(None), model.starts_at <= now),
            or_(model.ends_at.is_(None), model.ends_at > now),
        )
        .order_by(model.updated_at.desc(), model.id.desc())
    )


@router.get("/content/home")
def home_content(db: Db):
    appearance = db.scalar(active(AppearancePreset).limit(1))
    ads = list(db.scalars(active(SponsorAd).limit(3)))
    return {
        "appearance": {"palette": appearance.palette, "effect": appearance.effect}
        if appearance
        else None,
        "ads": [
            {
                "id": ad.id,
                "title": ad.title,
                "title_am": ad.title_am,
                "title_om": ad.title_om,
                "url": ad.destination_url,
                "image": f"/api/v1/content/sponsor-ads/{ad.id}/photo"
                if ad.photo_id
                else None,
            }
            for ad in ads
        ],
    }


@router.get("/content/sponsor-ads/{ad_id}/photo", response_class=Response)
def ad_photo(ad_id: UUID, db: Db):
    ad = db.scalar(active(SponsorAd).where(SponsorAd.id == str(ad_id)))
    photo = db.get(TerminalPhoto, ad.photo_id) if ad and ad.photo_id else None
    if not photo:
        raise Problem(404, "photo_not_found", "Photo not found.")
    return Response(
        read_photo(photo.storage_key),
        media_type="image/jpeg",
        headers={"X-Content-Type-Options": "nosniff"},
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


def row_from(db, model, row_id):
    row = db.get(model, str(row_id))
    if not row:
        raise Problem(404, "content_not_found", "Content not found.")
    return row


def save(db, actor, model, scope, values, row=None):
    if row and row.status != "draft":
        raise Problem(
            409,
            "content_not_draft",
            "Create a draft to edit published or archived content.",
        )
    if not row:
        row = model(id=str(uuid4()), **values)
        db.add(row)
    else:
        for field, value in values.items():
            setattr(row, field, value)
        row.updated_at = utc_now()
    record_event(db, actor.account.id, scope + ".saved", row.id)
    db.commit()
    return row


def change_state(db, actor, row, scope, action):
    if action == "publish" and row.status != "draft":
        raise Problem(409, "content_not_draft", "Only a draft can be published.")
    row.status = "published" if action == "publish" else "archived"
    row.updated_at = utc_now()
    record_event(db, actor.account.id, scope + "." + action, row.id)
    db.commit()
    return row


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
    return body.model_dump(exclude={"photo_id"}) | {"photo_id": photo_id}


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
def add_ad(body: AdInput, db: Db, actor: AdAdmin):
    return save(db, actor, SponsorAd, "ad", ad_values(db, actor, body))


@router.patch("/admin/sponsor-ads/{row_id}")
def update_ad(row_id: UUID, body: AdInput, db: Db, actor: AdAdmin):
    row = row_from(db, SponsorAd, row_id)
    return save(db, actor, SponsorAd, "ad", ad_values(db, actor, body, row), row)


@router.post("/admin/sponsor-ads/{row_id}/publish")
def publish_ad(row_id: UUID, db: Db, actor: AdAdmin):
    return change_state(db, actor, row_from(db, SponsorAd, row_id), "ad", "publish")


@router.delete("/admin/sponsor-ads/{row_id}", status_code=204)
def archive_ad(row_id: UUID, db: Db, actor: AdAdmin):
    change_state(db, actor, row_from(db, SponsorAd, row_id), "ad", "archive")


@router.get("/admin/appearance")
def themes(
    db: Db,
    _actor: ThemeAdmin,
    limit: PageLimit = 25,
    cursor: PageCursor = None,
    sort: SortOrder = "-updated_at",
):
    return collection(db, AppearancePreset, limit, cursor, sort, "themes")


@router.get("/admin/appearance/{row_id}")
def get_theme(row_id: UUID, db: Db, _actor: ThemeAdmin):
    return row_from(db, AppearancePreset, row_id)


def theme_values(body):
    return body.model_dump(exclude={"light_primary", "dark_primary"}) | {
        "palette": {
            "light_primary": body.light_primary,
            "dark_primary": body.dark_primary,
        }
    }


@router.post("/admin/appearance", status_code=201)
def add_theme(body: ThemeInput, db: Db, actor: ThemeAdmin):
    return save(db, actor, AppearancePreset, "appearance", theme_values(body))


@router.patch("/admin/appearance/{row_id}")
def edit_theme(row_id: UUID, body: ThemeInput, db: Db, actor: ThemeAdmin):
    return save(
        db,
        actor,
        AppearancePreset,
        "appearance",
        theme_values(body),
        row_from(db, AppearancePreset, row_id),
    )


@router.post("/admin/appearance/{row_id}/publish")
def publish_theme(row_id: UUID, db: Db, actor: ThemeAdmin):
    return change_state(
        db, actor, row_from(db, AppearancePreset, row_id), "appearance", "publish"
    )


@router.post("/admin/appearance/{row_id}/restore", status_code=201)
def restore_theme(row_id: UUID, db: Db, actor: ThemeAdmin):
    previous = row_from(db, AppearancePreset, row_id)
    row = AppearancePreset(
        id=str(uuid4()),
        label=previous.label,
        palette=previous.palette,
        effect=previous.effect,
        status="published",
        starts_at=utc_now(),
    )
    db.add(row)
    record_event(
        db, actor.account.id, "appearance.restored", row.id, previous_id=previous.id
    )
    db.commit()
    return row


@router.delete("/admin/appearance/{row_id}", status_code=204)
def archive_theme(row_id: UUID, db: Db, actor: ThemeAdmin):
    change_state(
        db, actor, row_from(db, AppearancePreset, row_id), "appearance", "archive"
    )
