from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Header, HTTPException, Request, UploadFile

from app.api.deps import CurrentUser, DbSession
from app.core.client_ip import client_ip
from app.schemas.screens import (
    Analysis,
    Answers,
    Batch,
    Correction,
    Creation,
    Device,
    Revision,
    Save,
    Start,
)
from app.services import screen_results as reports
from app.services import screen_runs as runs
from app.services import screen_studies as studies
from app.services.public_suggest_rate_limit import check_public_suggest_limit
from app.services import ai_meter, research_guide, survey_service, email_service

router = APIRouter()
Secret = Annotated[str, Header(alias="X-Run-Key")]
RetryKey = Annotated[UUID, Header(alias="Idempotency-Key")]


@router.post("/research/guide", response_model=research_guide.GuideReply)
async def research_guide_chat(body: research_guide.GuideRequest, db: DbSession, user: CurrentUser):
    if email_service.is_configured() and user.email_verified_at is None:
        raise HTTPException(403, "Подтвердите адрес почты для работы с ИИ.")
    await survey_service._ensure_member(db, body.organization_id, user, edit=True)
    if not check_public_suggest_limit(f"survey-ai:{user.id}"):
        raise HTTPException(429, "Слишком много запросов. Попробуйте позже.")
    if body.messages[-1].role != "user":
        raise HTTPException(422, "Добавьте описание задачи.")
    async with ai_meter.action(user, ai_meter.ACTION_TEMPLATE_RECOMMEND, organization_id=body.organization_id):
        return await research_guide.recommend(body.messages)


@router.get("/research")
async def catalog(
    db: DbSession,
    user: CurrentUser,
    organization_id: UUID,
    project_id: str | None = None,
    status: str | None = None,
    mine: bool = False,
    include_archived: bool = False,
):
    return await studies.catalog(
        db, user, organization_id, project_id, status, mine, include_archived
    )


@router.post("/screens", status_code=201)
async def create(body: Creation, key: RetryKey, db: DbSession, user: CurrentUser):
    return await studies.create(db, user, body, key)


@router.get("/screens/available")
async def available(user: CurrentUser):
    from app.core.config import settings

    return {"available": settings.FILE_STORAGE_BACKEND == "s3"}


@router.get("/screens/{sid}")
async def detail(sid: UUID, db: DbSession, user: CurrentUser):
    return await studies.detail(db, await studies.study(db, sid, user))


@router.put("/screens/{sid}/draft")
async def draft(sid: UUID, body: Save, db: DbSession, user: CurrentUser):
    return await studies.save(db, await studies.study(db, sid, user, write=True), body)


@router.post("/screens/{sid}/assets", status_code=201)
async def upload(sid: UUID, file: UploadFile, db: DbSession, user: CurrentUser):
    return await studies.upload(
        db, await studies.study(db, sid, user, write=True), file
    )


@router.post("/screens/{sid}/publish")
async def publish(sid: UUID, body: Revision, db: DbSession, user: CurrentUser):
    return await studies.publish(
        db, user, await studies.study(db, sid, user, write=True), body.revision
    )


@router.post("/screens/{sid}/stop")
async def stop(sid: UUID, db: DbSession, user: CurrentUser):
    return await studies.stop(db, await studies.study(db, sid, user, write=True))


@router.get("/screens/{sid}/results")
async def results(sid: UUID, version: int, db: DbSession, user: CurrentUser):
    return await reports.results(db, user, await studies.study(db, sid, user), version)


@router.post("/screens/{sid}/ai/estimate")
async def estimate(sid: UUID, body: Analysis, db: DbSession, user: CurrentUser):
    return await reports.analyse(
        db, user, await studies.study(db, sid, user, write=True), body
    )


@router.post("/screens/{sid}/ai/analyses")
async def analyse(
    sid: UUID, body: Analysis, key: RetryKey, db: DbSession, user: CurrentUser
):
    if not check_public_suggest_limit(f"survey-ai:{user.id}"):
        raise HTTPException(429, "ai_rate_limit")
    return await reports.analyse(
        db, user, await studies.study(db, sid, user, write=True), body, key
    )


@router.patch("/screens/{sid}/answers/{aid}/evaluation")
async def correct(
    sid: UUID,
    aid: UUID,
    version: int,
    body: Correction,
    db: DbSession,
    user: CurrentUser,
):
    return await reports.correct(
        db, user, await studies.study(db, sid, user, write=True), aid, body, version
    )


@router.get("/public/screens/runs/{rid}")
async def resume(rid: UUID, key: Secret, db: DbSession):
    return await runs.read(db, rid, key)


@router.post("/public/screens/runs/{rid}/heartbeat")
async def heartbeat(rid: UUID, key: Secret, db: DbSession):
    run = await runs.load(db, rid, key)
    if run.state == "active":
        await studies.query(
            db, "UPDATE screen_runs SET last_seen_at=now() WHERE id=:r", r=rid
        )
        await db.commit()
    return {"deadline": run.deadline_at}


@router.post("/public/screens/runs/{rid}/events")
async def events(rid: UUID, key: Secret, body: Batch, db: DbSession):
    return await runs.events(db, rid, key, body)


@router.post("/public/screens/runs/{rid}/answers")
async def answers(rid: UUID, key: Secret, body: Answers, db: DbSession):
    return await runs.answers(db, rid, key, body)


@router.post("/public/screens/runs/{rid}/finish")
async def finish(rid: UUID, key: Secret, db: DbSession):
    run = await runs.load(db, rid, key)
    if run.state != "completed":
        raise HTTPException(409, "unfinished_steps")
    return await runs.state(db, run)


@router.get("/public/screens/{token}")
async def welcome(token: str, device: Device, db: DbSession):
    v = await runs.publication(db, token, device)
    title = v.snapshot.get("welcomeTitle")
    return {
        "name": v.snapshot["name"] if title is None else title,
        "welcome": v.snapshot["welcome"],
        "version": v.number,
    }


@router.post("/public/screens/{token}/runs")
async def start(token: str, body: Start, key: Secret, db: DbSession, request: Request):
    if not check_public_suggest_limit(f"screen-start:{token}:{client_ip(request)}"):
        raise HTTPException(429, "start_rate_limit")
    return await runs.start(db, token, body, key)
