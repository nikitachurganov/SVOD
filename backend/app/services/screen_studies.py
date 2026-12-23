"""Shared catalog, private assets and immutable publications."""

import asyncio
import io
import json
import secrets
from uuid import UUID, uuid4

from fastapi import HTTPException
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy import select, text

from app.models.survey import Survey
from app.repositories import survey_repository
from app.services import billing_guard, storage_service, survey_service


async def query(db, sql, **params):
    return await db.execute(text(sql), params)


async def one(db, sql, **params):
    return (await query(db, sql, **params)).mappings().one_or_none()


async def rows(db, sql, **params):
    return (await query(db, sql, **params)).mappings().all()


async def study(db, sid, user=None, *, write=False, token=None, lock=False):
    stmt = select(Survey).where(Survey.kind == "screens")
    stmt = (
        stmt.where(Survey.public_token == token)
        if token is not None
        else stmt.where(Survey.id == sid)
    )
    if write or lock:
        stmt = stmt.with_for_update()
    obj = (await db.execute(stmt)).scalar_one_or_none()
    if not obj:
        raise HTTPException(404, "study_not_found")
    if user:
        await survey_service._ensure_member(db, obj.organization_id, user, edit=write)
    return obj


async def catalog(db, user, org, project, status, mine, archived):
    surveys = await survey_service.list_surveys(
        db,
        user,
        org,
        project_id=project,
        status_filter=status,
        mine=mine,
        include_archived=archived,
    )
    items = [dict(s.model_dump(mode="json"), kind="survey") for s in surveys]
    stmt = select(Survey).where(Survey.kind == "screens", Survey.organization_id == org)
    if project:
        stmt = stmt.where(Survey.project_id == UUID(project))
    if mine:
        stmt = stmt.where(Survey.created_by_user_id == user.id)
    if status:
        stmt = stmt.where(Survey.status == status)
    elif not archived:
        stmt = stmt.where(Survey.status != "archived")
    studies = (await db.execute(stmt)).scalars().all()
    if studies:
        counts = await rows(
            db,
            """
            SELECT v.survey_id, count(*) FILTER(WHERE r.state='completed') AS completed,
                count(*) FILTER(WHERE r.state<>'completed') AS unfinished, max(r.started_at) AS recent
            FROM screen_versions v JOIN screen_runs r ON r.version_id=v.id
            WHERE v.survey_id=ANY(CAST(:ids AS uuid[])) AND NOT r.locked GROUP BY v.survey_id
        """,
            ids=[s.id for s in studies],
        )
        by_id = {r.survey_id: r for r in counts}
        for s in studies:
            count = by_id.get(s.id)
            item = survey_service._to_list_item(s, 0, count.recent if count else None)
            items.append(
                dict(
                    item.model_dump(mode="json"),
                    kind="screens",
                    completed=count.completed if count else 0,
                    unfinished=count.unfinished if count else 0,
                )
            )
    return sorted(items, key=lambda x: x["updated_at"], reverse=True)


async def create(db, user, body, key):
    org = body.organization_id
    await survey_service._ensure_member(db, org, user, edit=True)
    data = body.draft.verify(False)
    if any(s.get("assets") for s in data["steps"]):
        raise HTTPException(422, "unknown_asset")
    await query(db, "SELECT pg_advisory_xact_lock(hashtext(:key))", key=str(key))
    prev = await one(
        db, "SELECT survey_id FROM screen_studies WHERE create_key=:key", key=key
    )
    if prev:
        item = await study(db, prev.survey_id, user, write=True)
        if item.organization_id != org or item.created_by_user_id != user.id:
            raise HTTPException(409, "key_conflict")
        return {"id": item.id}
    project = await survey_service._resolve_project_for_new_survey(
        db, user, org, str(body.project_id) if body.project_id else None
    )
    item = await survey_repository.create(
        db,
        Survey(
            kind="screens",
            name=data["name"].strip() or "Новый тест",
            organization_id=org,
            project=project,
            created_by_user_id=user.id,
            pages=[],
            public_token=secrets.token_urlsafe(24),
        ),
    )
    await query(
        db,
        """INSERT INTO screen_studies(survey_id,draft,create_key)
        VALUES(:id,CAST(:data AS jsonb),:key)""",
        id=item.id,
        data=json.dumps(data),
        key=key,
    )
    await db.commit()
    return {"id": item.id}


async def detail(db, item):
    record = await one(db, "SELECT * FROM screen_studies WHERE survey_id=:s", s=item.id)
    versions = await rows(
        db,
        """SELECT number,published_at FROM screen_versions
        WHERE survey_id=:s ORDER BY number DESC""",
        s=item.id,
    )
    assets = await rows(
        db,
        """SELECT id,object_key,width,height FROM screen_assets
        WHERE survey_id=:s""",
        s=item.id,
    )
    needed = {a for s in record.draft["steps"] for a in s.get("assets", {}).values()}
    links = {}
    for a in assets:
        if str(a.id) in needed:
            links[str(a.id)] = {
                "width": a.width,
                "height": a.height,
                "url": await storage_service.create_download_url(a.object_key),
            }
    return {
        "id": item.id,
        "status": item.status,
        "token": item.public_token,
        "organization": item.organization_id,
        "project": item.project.name,
        "draft": record.draft,
        "revision": record.revision,
        "assets": links,
        "versions": [dict(v) for v in versions],
        "stoppedAt": record.stopped_at,
    }


async def verify_assets(db, sid, snapshot):
    ids = {UUID(a) for s in snapshot["steps"] for a in s.get("assets", {}).values()}
    if ids:
        result = await rows(
            db,
            """SELECT id FROM screen_assets WHERE survey_id=:s
            AND id=ANY(CAST(:ids AS uuid[]))""",
            s=sid,
            ids=list(ids),
        )
        if len(result) != len(ids):
            raise HTTPException(422, "unknown_asset")


async def save(db, item, body):
    data = body.draft.verify(False)
    await verify_assets(db, item.id, data)
    updated = await one(
        db,
        """UPDATE screen_studies SET draft=CAST(:data AS jsonb),revision=revision+1
        WHERE survey_id=:s AND revision=:rev RETURNING revision""",
        data=json.dumps(data),
        s=item.id,
        rev=body.revision,
    )
    if not updated:
        raise HTTPException(409, "revision_conflict")
    item.name = data["name"].strip() or "Новый тест"
    await query(db, "UPDATE surveys SET updated_at=now() WHERE id=:s", s=item.id)
    await db.commit()
    return {"revision": updated.revision}


async def publish(db, user, item, revision):
    from app.schemas.screens import Draft

    rec = await one(db, "SELECT * FROM screen_studies WHERE survey_id=:s", s=item.id)
    if rec.revision != revision:
        raise HTTPException(409, "revision_conflict")
    snap = Draft.model_validate(rec.draft).publication_snapshot()
    await verify_assets(db, item.id, snap)
    if item.status != "open":
        await billing_guard.ensure_can_open_survey(db, user)
    await billing_guard.ensure_questions_within_limit(
        db, user, [s for s in snap["steps"] if "fields" in s]
    )
    existing = await one(
        db,
        """SELECT number FROM screen_versions
        WHERE survey_id=:s AND source_revision=:r""",
        s=item.id,
        r=revision,
    )
    number = existing.number if existing else (rec.current_version or 0) + 1
    if not existing:
        vid = uuid4()
        await query(
            db,
            """INSERT INTO screen_versions(id,survey_id,number,source_revision,snapshot,published_by)
            VALUES(:id,:s,:n,:r,CAST(:d AS jsonb),:u)""",
            id=vid,
            s=item.id,
            n=number,
            r=revision,
            d=json.dumps(snap),
            u=user.id,
        )
        for step in snap["steps"]:
            for device, asset in step.get("assets", {}).items():
                await query(
                    db,
                    "INSERT INTO screen_version_assets VALUES(:v,:step,:d,:a)",
                    v=vid,
                    step=step["id"],
                    d=device,
                    a=UUID(asset),
                )
    await query(
        db,
        """UPDATE screen_studies SET current_version=:n,stopped_at=NULL
        WHERE survey_id=:s""",
        n=number,
        s=item.id,
    )
    item.status = "open"
    await db.commit()
    return {"version": number, "token": item.public_token}


async def stop(db, item):
    if item.status == "draft":
        raise HTTPException(409, "not_published")
    item.status = "closed"
    deadlines = await survey_repository.stop_screen_runs(db, [item.id])
    await db.commit()
    return {"deadline": deadlines[item.id]}


def normalize(data):
    try:
        with Image.open(io.BytesIO(data), formats=["PNG", "JPEG", "WEBP"]) as img:
            w, h = img.size
            if max(w, h) > 32768 or w * h > 32000000:
                raise HTTPException(413, "image_dimensions")
            if getattr(img, "is_animated", False):
                raise HTTPException(415, "static_images_only")
            fmt = img.format
            img.load()
            image = ImageOps.exif_transpose(img)
            if fmt == "JPEG":
                image = image.convert("RGB")
            elif image.mode not in ("RGBA", "RGB"):
                image = image.convert("RGBA")
            image.info.clear()
            out = io.BytesIO()
            image.save(out, format=fmt, quality=95, lossless=True)
            return out.getvalue(), Image.MIME[fmt], image.width, image.height
    except (
        UnidentifiedImageError,
        OSError,
        Image.DecompressionBombError,
        ValueError,
        SyntaxError,
    ):
        raise HTTPException(415, "invalid_image") from None


async def upload(db, item, file):
    limit = 20 * 1024 * 1024
    raw = await file.read(limit + 1)
    if len(raw) > limit:
        raise HTTPException(413, "image_size")
    data, mime, width, height = await asyncio.to_thread(normalize, raw)
    aid = uuid4()
    key = f"screens/{item.organization_id}/{item.id}/{aid}"
    try:
        await storage_service.upload_bytes(key, data, mime)
        url = await storage_service.create_download_url(key)
    except Exception as exc:
        raise HTTPException(503, "storage_unavailable") from exc
    try:
        await query(
            db,
            """INSERT INTO screen_assets(id,survey_id,object_key,mime,byte_size,width,height)
            VALUES(:id,:s,:k,:m,:b,:w,:h)""",
            id=aid,
            s=item.id,
            k=key,
            m=mime,
            b=len(data),
            w=width,
            h=height,
        )
        await db.commit()
    except Exception:
        await storage_service.delete_object(key)
        raise
    return {"id": aid, "url": url, "width": width, "height": height}
