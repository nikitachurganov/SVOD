"""Durable batches. A lost POST response is ambiguous, never retry it blindly."""
import csv
from datetime import datetime
import io
import logging
import re
import uuid

import httpx
from sqlalchemy import text

from app.core.config import settings
from app.core.database import async_session_factory

log = logging.getLogger(__name__)
DEFAULT_TARGETS = {"4": "ym-register", "5": "first_survey_created", "6": "first_survey_published",
                   "7": "first_author_response", "8": "first_payment"}
COLUMNS = {"offline_conversions": "batch_id", "user_params": "params_batch_id"}


def targets():
    result = DEFAULT_TARGETS | settings.METRIKA_TARGETS
    if (result.keys() != DEFAULT_TARGETS.keys() or len(set(result.values())) != 5
            or not all(re.fullmatch(r"[a-zA-Z0-9_-]{1,100}", value) for value in result.values())):
        raise ValueError("Invalid METRIKA_TARGETS")
    return result


def csv_file(kind, rows):
    stream = io.StringIO(newline="")
    writer = csv.writer(stream)
    if kind == "user_params":
        writer.writerow(["clientID", "key", "value"])
        for row in rows:
            field = "first_creation_method" if row.stage == 5 else "first_payment_type"
            writer.writerow([row.client_id, field, row.method if row.stage == 5 else row.purchase_type])
    else:
        mapping = targets()
        writer.writerow(["ClientId", "Target", "DateTime", "Price", "Currency"])
        for row in rows:
            price = None if row.stage != 8 else f"{row.amount_kopecks // 100}.{row.amount_kopecks % 100:02d}"
            writer.writerow([row.client_id, mapping[str(row.stage)], int(row.occurred_at.timestamp()),
                             price, row.currency])
    return stream.getvalue().encode("utf-8")


async def candidates(session, kind, since):
    column = COLUMNS[kind]
    condition = """
        AND e.stage IN (5,8) AND NOT EXISTS (
            SELECT FROM analytics_authors other WHERE other.client_id=a.client_id AND other.user_id<>a.user_id
        )""" if kind == "user_params" else ""
    return (await session.execute(text(f"""
        SELECT e.*,a.client_id FROM analytics_events e
        JOIN analytics_authors a USING (user_id) JOIN users u ON u.id=e.user_id
        JOIN analytics_events registration ON registration.user_id=e.user_id AND registration.stage=4
        WHERE NOT registration.excluded AND NOT u.is_internal AND NOT e.excluded AND e.origin='live' AND NOT a.legacy
        AND a.client_id IS NOT NULL AND e.{column} IS NULL AND e.occurred_at>=:since
        AND e.occurred_at <= statement_timestamp() {condition}
        ORDER BY e.occurred_at,e.user_id,e.stage LIMIT 10000 FOR UPDATE OF e SKIP LOCKED
    """), {"since": since})).all()


def endpoint(kind):
    return f"https://api-metrika.yandex.net/management/v1/counter/{settings.METRIKA_COUNTER_ID}/{kind}"


async def receipt(session, batch, response):
    response.raise_for_status()
    upload = response.json()["uploading"]
    number = int(upload["id"])
    if number <= 0:
        raise ValueError("Invalid upload ID")
    remote = upload["status"].lower()
    status = {"processed": "processed", "linkage_failure": "unlinked"}.get(remote, "pending")
    await session.execute(text("""
        UPDATE analytics_batches SET upload_id=:number, status=:status, remote_status=:remote,
            updated_at=now() WHERE id=:id
    """), dict(number=str(number), status=status, remote=remote, id=batch))
    await session.commit()
    return number, status


async def send(session, client, kind, since):
    rows = await candidates(session, kind, since)
    if not rows:
        await session.rollback()
        return
    content = csv_file(kind, rows)
    batch = uuid.uuid4()
    await session.execute(text("""
        INSERT INTO analytics_batches(id,kind,counter_id) VALUES (:id,:kind,:counter)
    """), dict(id=batch, kind=kind, counter=settings.METRIKA_COUNTER_ID))
    await session.execute(text(f"""
        UPDATE analytics_events SET {COLUMNS[kind]}=:id WHERE user_id=:uid AND stage=:stage
    """), [dict(id=batch, uid=row.user_id, stage=row.stage) for row in rows])
    await session.commit()
    url = endpoint(kind)
    params = kind == "user_params"
    path = "/uploadings/upload" if params else "/upload"
    query = {"action": "update"} if params else {"comment": batch.hex}
    try:
        response = await client.post(url + path, params=query, files={"file": ("svod.csv", content, "text/csv")})
        number, status = await receipt(session, batch, response)
        if params and status == "pending":
            await receipt(session, batch, await client.post(f"{url}/uploading/{number}/confirm"))
    except Exception:
        await session.rollback()
        await session.execute(text("UPDATE analytics_batches SET status='review', updated_at=now() WHERE id=:id"),
                              {"id": batch})
        await session.commit()
        raise


async def run(session, client, since):
    # A worker may have died after persisting a batch but before saving the receipt.
    await session.execute(text("""
        UPDATE analytics_batches SET status='review',updated_at=now()
        WHERE (status='sending' AND created_at<now()-interval '15 minutes')
           OR (status='pending' AND created_at<now()-interval '24 hours')
    """))
    await session.commit()
    pending = (await session.execute(text("""
        SELECT id,kind,upload_id FROM analytics_batches WHERE status='pending' AND counter_id=:counter
    """), {"counter": settings.METRIKA_COUNTER_ID})).all()
    for batch in pending:
        try:
            url = f"{endpoint(batch.kind)}/uploading/{int(batch.upload_id)}"
            await receipt(session, batch.id, await client.get(url))
        except Exception:
            await session.rollback()
            log.exception("Could not check Metrika batch %s", batch.id)
    for kind in COLUMNS:
        try:
            await send(session, client, kind, since)
        except Exception:
            await session.rollback()
            log.exception("Metrika %s export failed, check batch status", kind)


async def hourly():
    async with async_session_factory() as session:
        await session.execute(text("DELETE FROM analytics_transitions WHERE created_at<now()-interval '30 days'"))
        await session.commit()
        if not (settings.METRIKA_TOKEN and settings.METRIKA_COUNTER_ID > 0 and settings.METRIKA_EXPORT_FROM):
            return
        since = datetime.fromisoformat(settings.METRIKA_EXPORT_FROM)
        if not since.tzinfo:
            raise ValueError("METRIKA_EXPORT_FROM must include a timezone")
        async with httpx.AsyncClient(headers={"Authorization": "OAuth " + settings.METRIKA_TOKEN},
                                     timeout=30, trust_env=False) as client:
            await run(session, client, since)
