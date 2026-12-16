from datetime import datetime, time, timedelta, timezone
from hashlib import sha256
from uuid import uuid4
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from sqlalchemy import func, select

from app.core.config import settings
from app.models.support import Audit, Outbox, now

MSK = ZoneInfo("Europe/Moscow")


def allowed(admin_id):
    ids = {x.strip() for x in settings.SUPPORT_ADMIN_IDS.split(",")}
    return "*" in ids or str(admin_id) in ids


def require(condition, status=409, message="Обновите карточку и проверьте статус"):
    if not condition:
        raise HTTPException(status, message)


def digest(value: str):
    return sha256(value.encode()).hexdigest()


def midnight(day):
    return datetime.combine(day, time(), MSK).astimezone(timezone.utc)


def period(column, start, end):
    conditions = []
    if start:
        conditions.append(column >= midnight(start))
    if end:
        conditions.append(column < midnight(end + timedelta(days=1)))
    return conditions


def working_seconds(moment):
    local = moment.astimezone(MSK)
    elapsed = (local - local.replace(hour=1, minute=0, second=0, microsecond=0)).total_seconds()
    return local.date().toordinal() * 57600 + max(0, min(elapsed, 57600))


def overdue_cutoff(moment):
    local = moment.astimezone(MSK)
    start = local.replace(hour=1, minute=0, second=0, microsecond=0)
    seconds = working_seconds(moment) - working_seconds(start) - 14400
    return start + timedelta(seconds=seconds, hours=-8 if seconds < 0 else 0)


async def page_of(db, query, page, size):
    total = await db.scalar(select(func.count()).select_from(query.order_by(None).subquery()))
    rows = (await db.execute(query.offset((page - 1) * size).limit(size))).all()
    return dict(total=total, page=page, page_size=size, items=rows)


def audit(db, event, obj, actor=None, customer=None, *, channel="web", reason=None, result="ok"):
    request_id = uuid4()
    db.add(
        Audit(
            actor_id=actor,
            customer_id=customer,
            channel=channel,
            event=event,
            object_id=obj,
            reason=reason,
            result=result,
            request_id=request_id,
        )
    )
    return request_id


def notify(db, kind, key, **data):
    # The worker expands this transactional event only to links active at event time.
    if settings.SUPPORT_TELEGRAM and settings.SUPPORT_BOT_TOKEN:
        db.add(
            Outbox(
                event_key=f"{kind}:{key}",
                channel="broadcast",
                recipient="admins",
                payload={"kind": kind, **data},
                created_at=now(),
            )
        )
