from __future__ import annotations

import asyncio
import logging
from prometheus_client import start_http_server

from app.core.config import settings
from app.core.database import async_session_factory
from app.services import account_deletion_service, metrika_export
from app.services import mcp_oauth_service, ops_alert_service, payment_service, subscription_lifecycle_service

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("svod.worker")

# What the billing tick does, each in a session of its own so one failure does not stop the rest
_BILLING_STEPS = (
    ("payments", payment_service.reconcile_open),
    ("ops alerts", ops_alert_service.run),
    ("subscriptions", subscription_lifecycle_service.process_due),
    ("scheduled deletions", account_deletion_service.process_scheduled_deletions),
    ("deletion reminders", account_deletion_service.send_deletion_reminders),
)


async def run_billing_tick() -> None:
    for name, step in _BILLING_STEPS:
        try:
            async with async_session_factory() as session:
                result = await step(session)
            if result:
                logger.info("Billing tick, %s: %s", name, dict(result) if hasattr(result, "items") else result)
        except Exception:
            logger.exception("Billing tick, %s, failed", name)


async def export_loop() -> None:
    while True:
        try:
            await metrika_export.hourly()
        except Exception:
            logger.exception("Hourly Metrika job failed")
        await asyncio.sleep(3600)


async def run() -> None:
    start_http_server(settings.WORKER_METRICS_PORT)
    await asyncio.gather(export_loop(), billing_loop())


async def billing_loop() -> None:
    while True:
        if settings.BILLING_ENABLED:
            await run_billing_tick()
        if settings.MCP_PUBLIC_URL:
            try:
                async with async_session_factory() as session:
                    await mcp_oauth_service.prune_expired(session)
            except Exception:
                logger.exception("Could not remove expired MCP grants")
        await asyncio.sleep(max(settings.BILLING_TICK_SECONDS, 1))


if __name__ == "__main__":
    asyncio.run(run())
