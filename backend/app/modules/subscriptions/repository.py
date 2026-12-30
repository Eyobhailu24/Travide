from app.core.config import settings
from app.core.problems import Problem
from app.modules.subscriptions.models import Plan
from sqlalchemy import func, select


def plan_view(plan):
    fields = (
        "id",
        "name",
        "name_am",
        "name_om",
        "default_minor",
        "status",
        "is_default",
        "chapa_enabled",
        "version",
        "created_at",
        "updated_at",
        "android_product",
        "android_offer",
        "ios_product",
        "android_price_label",
        "ios_price_label",
    )
    return {key: getattr(plan, key) for key in fields} | {
        "currency": "ETB",
        "period": "month",
        "web_enabled": bool(plan.chapa_enabled and settings().chapa_secret_key),
    }


def get_plan(db, plan_id, *, lock=False):
    query = select(Plan).where(Plan.id == plan_id)
    row = db.scalar(
        query.with_for_update().execution_options(populate_existing=True)
        if lock
        else query
    )
    if row is None:
        raise Problem(404, "plan_not_found", "Pricing plan not found.")
    return row


def plan_page(db, *, page, page_size, sort, q="", status=None, public=False):
    statement = select(Plan)
    if public:
        statement = statement.where(Plan.status == "published")
    elif status:
        statement = statement.where(Plan.status == status)
    if q:
        statement = statement.where(
            Plan.name.icontains(q, autoescape=True)
            | Plan.name_am.icontains(q, autoescape=True)
            | Plan.name_om.icontains(q, autoescape=True)
        )
    total = db.scalar(select(func.count()).select_from(statement.subquery()))
    pages = max(1, (total + page_size - 1) // page_size)
    page = min(page, pages)
    column = getattr(Plan, sort.removeprefix("-"))
    order = column.desc() if sort.startswith("-") else column.asc()
    rows = db.scalars(
        statement.order_by(Plan.is_default.desc(), order, Plan.id)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return {
        "items": [plan_view(row) for row in rows],
        "page": page,
        "page_size": page_size,
        "page_count": pages,
        "total": total,
    }
