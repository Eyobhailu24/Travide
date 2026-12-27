import asyncio
import logging
from app.modules.notifications.services.dispatch import tick

logger = logging.getLogger(__name__)


async def run_worker(stop: asyncio.Event):
    while not stop.is_set():
        try:
            await asyncio.to_thread(tick)
        except Exception as failure:
            logger.warning(
                "Notification worker cycle failed (%s)", type(failure).__name__
            )
        try:
            await asyncio.wait_for(stop.wait(), timeout=10)
        except TimeoutError:
            pass
