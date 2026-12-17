"""One long-poll consumer per token. Persist offset and commands in the same commit."""

import asyncio
import logging
from datetime import timedelta

from aiogram import Bot
from sqlalchemy import text

from app.core.config import settings
from app.core.database import async_session_factory, engine
from app.models.support import BotState, now
from app.services.support_common import digest
from app.services.support_telegram import enabled, handle


async def process_update(db, key, update):
    # A redelivery after the DB commit must not consume a second code or perform an action twice.
    marker = f"update:{key}:{update.update_id}"
    if await db.get(BotState, marker):
        return None
    result = await handle(db, update)
    db.add(BotState(key=marker, value=update.update_id))
    await db.merge(BotState(key=key, value=update.update_id + 1, updated_at=now()))
    return result


async def run():
    if not enabled():
        return
    token = settings.SUPPORT_BOT_TOKEN
    key = "offset:" + digest(token)
    async with engine.connect() as conn, Bot(token) as bot:
        if not await conn.scalar(text("select pg_try_advisory_lock(hashtext(:key))"), {"key": key}):
            return
        await conn.commit()
        async with async_session_factory() as db:
            cursor = await db.get(BotState, key)
            offset = cursor.value if cursor and cursor.updated_at > now() - timedelta(days=7) else None
        while True:
            try:
                updates = await bot.get_updates(
                    offset=offset, timeout=25, allowed_updates=["message", "callback_query"]
                )
                for update in updates:
                    async with async_session_factory.begin() as db:
                        result = await process_update(db, key, update)
                    offset = update.update_id + 1
                    if update.callback_query:
                        try:
                            await bot.answer_callback_query(update.callback_query.id)
                        except Exception:
                            pass
                    if result:
                        tid, body, markup = result
                        await bot.send_message(tid, body, reply_markup=markup)
            except Exception as exc:
                logging.warning("Support polling failed (%s)", type(exc).__name__)
                await asyncio.sleep(5)


if __name__ == "__main__":
    asyncio.run(run())
