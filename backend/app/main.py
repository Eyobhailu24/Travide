import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from uuid import uuid4

from fastapi import FastAPI, Request

from app.api.router import router
from app.core.config import settings
from app.core.database import SessionLocal
from app.core.problems import install_problem_handlers
from app.integrations.google_routes.client import create_google_routes


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings().validate_runtime()
    app.state.google_routes = create_google_routes()
    from app.modules.notifications.worker import run_worker

    stop = asyncio.Event()
    worker = (
        asyncio.create_task(run_worker(stop))
        if settings().notification_worker_enabled
        else None
    )
    try:
        yield
    finally:
        stop.set()
        if worker is not None:
            await worker
        if app.state.google_routes is not None:
            await app.state.google_routes.transport.close()


app = FastAPI(title="Travide API", version="0.1.0", lifespan=lifespan)
install_problem_handlers(app)
app.include_router(router)


@app.middleware("http")
async def assign_request_id(request: Request, call_next):
    request.state.request_id = str(uuid4())
    response = await call_next(request)
    response.headers["X-Request-Id"] = request.state.request_id
    if request.url.path.startswith("/api/v1/"):
        response.headers["Cache-Control"] = "private, no-store"
    return response


@app.get("/health", tags=["Service"])
def health():
    return {"status": "ok"}


@app.get("/ready", tags=["Service"])
def readiness():
    from sqlalchemy import text
    from sqlalchemy.exc import SQLAlchemyError
    from starlette.responses import JSONResponse

    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        return JSONResponse({"status": "database_unavailable"}, status_code=503)
    return {"status": "ready"}
