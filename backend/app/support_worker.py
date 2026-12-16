"""Independent support timers and durable delivery. Billing never waits for a messaging channel."""

import asyncio
import logging
from datetime import timedelta
from uuid import UUID

from aiogram import Bot
from aiogram.types import InlineKeyboardMarkup
from sqlalchemy import delete, or_, select

from app.constants.roles import ROLE_ADMIN
from app.core.config import settings
from app.core.database import async_session_factory
from app.models.payment import Payment
from app.models.support import (
    BotButton,
    BotState,
    Outbox,
    RefundEvent,
    SupportSession,
    TelegramLink,
    now,
)
from app.models.support import RefundRequest as Ticket
from app.models.user import User
from app.services import email_service, payment_service, refund_service, support_view
from app.services import support_telegram as tg
from app.services.support_common import MSK, notify, overdue_cutoff


async def send(db, row, bot):
    if row.channel == "email":
        uid = UUID(row.recipient)
        user = await db.get(User, uid)
        e = await db.get(RefundEvent, UUID(row.payload["event_id"]))
        if not user or not user.is_active or not e or not e.public:
            return "skipped"
        t = await db.get(Ticket, e.request_id)
        if not t or t.customer_id != user.id:
            return "skipped"
        permitted = await db.scalar(
            select(Payment.id).where(Payment.id == t.payment_id, refund_service.access(uid))
        )
        if not permitted:
            return "skipped"
        amount = (
            tg.money(e.amount_kopecks, (await db.get(Payment, t.payment_id)).currency)
            if e.amount_kopecks
            else ""
        )
        if not await email_service.send_email(
            to=user.email,
            subject=f"СВОД · Заявка №В-{t.number}",
            text=f"{tg.STATES[e.status]} {amount}\n{e.message}\nОтветить можно в профиле СВОДа.",
        ):
            raise RuntimeError("SMTP")
        return "sent"
    if not bot:
        return "skipped"
    if row.channel == "broadcast":
        links = await db.scalars(select(TelegramLink).where(TelegramLink.linked_at <= row.created_at))
        for link in links:
            if row.payload["kind"] in link.preferences:
                db.add(
                    Outbox(
                        channel="telegram",
                        recipient=str(link.id),
                        event_key=row.event_key,
                        payload=row.payload,
                    )
                )
        return "sent"
    link = await db.get(TelegramLink, UUID(row.recipient), with_for_update=True)
    if not link or not link.linked_at or not link.telegram_id or link.telegram_id <= 0:
        return "skipped"
    if not tg.active(await db.get(User, link.admin_id)):
        return "skipped"
    body, button = await tg.notification(db, link, row.payload)
    if not body:
        return "skipped"
    markup = InlineKeyboardMarkup(inline_keyboard=[[button]]) if button else None
    await bot.send_message(link.telegram_id, body, reply_markup=markup)
    return "sent"


async def deliver(db, bot):
    query = select(Outbox).where(Outbox.next_try <= now(), Outbox.result == "pending")
    if not bot:
        query = query.where(Outbox.channel == "email")
    row = await db.scalar(
        query.order_by(Outbox.next_try, Outbox.id).limit(1).with_for_update(skip_locked=True)
    )
    if not row:
        return False
    row.attempts += 1
    try:
        async with db.begin_nested():
            result = await send(db, row, bot)
        row.result = result
        row.next_try = None
    except Exception as exc:
        logging.warning("Delivery %s failed (%s)", row.id, type(exc).__name__)
        if row.attempts >= 5:
            row.result = "failed"
            row.next_try = None
        else:
            row.next_try = now() + timedelta(seconds=30 * 2 ** (row.attempts - 1))
    return True


async def maintenance(db):
    current = now()
    active = select(User.id).where(User.is_active, User.deletion_requested_at.is_(None))
    q = select(SupportSession).where(SupportSession.ended_at.is_(None)).with_for_update(skip_locked=True)
    for s in await db.scalars(
        q.where(
            or_(
                SupportSession.expires_at <= current,
                SupportSession.admin_id.not_in(active.where(User.role == ROLE_ADMIN)),
                SupportSession.customer_id.not_in(active.where(User.role != ROLE_ADMIN)),
            )
        )
    ):
        support_view.close(db, s, "expired" if s.expires_at <= current else "revoked")
    if not tg.enabled():
        return
    await db.execute(
        delete(BotState).where(
            BotState.key.like("update:%"), BotState.updated_at < current - timedelta(days=7)
        )
    )
    await db.execute(delete(BotButton).where(BotButton.created_at < current - timedelta(minutes=10)))
    await db.execute(
        delete(TelegramLink).where(TelegramLink.linked_at.is_(None), TelegramLink.expires_at < current)
    )
    await db.execute(
        delete(BotState).where(
            BotState.key.like("attempt:%"), BotState.updated_at < current - timedelta(minutes=5)
        )
    )
    q = (
        select(Ticket)
        .where(
            Ticket.first_reply_at.is_(None),
            Ticket.status.not_in(refund_service.CLOSED),
            Ticket.overdue_sent.is_(False),
            Ticket.submitted_at <= overdue_cutoff(current),
        )
        .with_for_update(skip_locked=True)
    )
    for t in await db.scalars(q):
        t.overdue_sent = True
        notify(db, "overdue", t.id, ticket_id=str(t.id))
    local = current.astimezone(MSK)
    if local.hour >= 17:
        key = "daily:" + str(local.date())
        if not await db.scalar(select(Outbox.id).where(Outbox.event_key == key)):
            notify(db, "daily", local.date())


async def check_refunds():
    async with async_session_factory() as db:
        ids = list(
            await db.scalars(
                select(Ticket.id)
                .where(Ticket.next_check <= now(), Ticket.status == "pending")
                .order_by(Ticket.next_check)
                .limit(100)
            )
        )
    for tid in ids:
        try:
            async with async_session_factory.begin() as db:
                t, p = await refund_service.locked(db, tid)
                if t.status != "pending" or t.next_check > now():
                    continue
                settlement = await refund_service.verify(db, t, p)
                done = t.status == "completed"
                t.version += 1
                msg = (
                    (
                        "Подтверждён полный возврат"
                        if p.refunded_kopecks == p.amount_kopecks
                        else "Подтверждён частичный возврат"
                    )
                    if done
                    else ""
                )
                refund_service.event(db, t, None, "verification", msg, done, "worker", done)
            await payment_service.announce(settlement)
        except Exception as exc:
            logging.warning("Refund %s failed (%s)", tid, type(exc).__name__)


async def timers():
    async with async_session_factory.begin() as db:
        await maintenance(db)
    await check_refunds()


async def repeat(fn, delay):
    while True:
        try:
            await fn()
        except Exception as exc:
            logging.warning("Support worker failed (%s)", type(exc).__name__)
        await asyncio.sleep(delay)


async def run():
    # A malformed bot token must not stop email or financial reconciliation.
    try:
        bot = Bot(settings.SUPPORT_BOT_TOKEN) if tg.enabled() else None
    except Exception:
        logging.error("Support bot token is invalid")
        bot = None

    async def dispatch():
        for _ in range(50):
            async with async_session_factory.begin() as db:
                if not await deliver(db, bot):
                    break

    try:
        await asyncio.gather(repeat(timers, 30), repeat(dispatch, 3))
    finally:
        if bot:
            await bot.session.close()


if __name__ == "__main__":
    asyncio.run(run())
