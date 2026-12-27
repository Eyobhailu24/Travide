import asyncio
from app.api.router import router  # noqa: F401 - Register all ORM models before starting a standalone worker.
from app.modules.notifications.worker import run_worker

if __name__ == "__main__":
    asyncio.run(run_worker(asyncio.Event()))
