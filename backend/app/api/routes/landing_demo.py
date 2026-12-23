import json
import re
from datetime import datetime
from pydantic import BaseModel, Field
from sqlalchemy import text
from app.services.author_funnel import digest

from fastapi import APIRouter, HTTPException, Request, status

from app.api.deps import DbSession
from app.core.client_ip import client_ip
from app.core.config import settings
from app.schemas.landing_demo import LandingDemoRequest, LandingDemoResponse, LandingFeedbackRequest
from app.services import ai_meter, email_service, landing_demo_service
from app.services.public_suggest_rate_limit import check_limit

router = APIRouter()


class Transition(BaseModel):
    key: str = Field(pattern=r"^[a-f0-9]{32}$")
    client_id: str | None = Field(default=None, pattern=r"^\d{1,32}$")
    entry: str = Field(pattern=r"^/[a-z0-9_/-]{0,180}$")
    page: str = Field(pattern=r"^/[a-z0-9_/-]{0,180}$")
    button: str = Field(pattern=r"^[a-z0-9_]{1,48}$")
    position: str = Field(pattern=r"^[a-z0-9_]{1,48}$")
    referrer: str = Field(pattern=r"^[a-z0-9.-]{0,253}$")
    first_at: datetime
    source: str = Field(pattern=r"^[\w. +~-]{1,200}$")
    tags: dict[str, str] = Field(default_factory=dict, max_length=6)


@router.post("/transition", status_code=204)
async def save_transition(payload: Transition, request: Request, session: DbSession) -> None:
    if request.cookies.get("svod_internal") == "1":
        return
    if not check_limit(f"transition:{client_ip(request)}", window_sec=60, max_calls=100):
        raise HTTPException(429)
    data = payload.model_dump(mode="json", exclude={"key"})
    data["tags"] = {k: v for k, v in payload.tags.items()
                    if k in {"utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "yclid"}
                    and re.fullmatch(r"[\w. +~%:-]{1,200}", v)}
    await session.execute(text("""
        INSERT INTO analytics_transitions(key_hash,touch) VALUES (:key,CAST(:data AS jsonb))
        ON CONFLICT DO NOTHING
    """), {"key": digest(payload.key), "data": json.dumps(data)})
    await session.commit()


_HOUR = 3600.0
_DAY = 24 * _HOUR


@router.post("/feedback", status_code=status.HTTP_204_NO_CONTENT)
async def send_landing_feedback(payload: LandingFeedbackRequest, request: Request) -> None:
    if not check_limit(f"landing_feedback:{client_ip(request)}", window_sec=_HOUR, max_calls=5):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Попробуйте ещё раз через час.")
    if not check_limit("landing_feedback:all", window_sec=_HOUR, max_calls=100):
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Форма временно недоступна.")
    sent = await email_service.send_email(
        to="support@svodservice.ru",
        subject="Обратная связь с сайта СВОД",
        text=f"Почта для ответа: {payload.email}\n\n{payload.message}",
    )
    if not sent:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Не удалось отправить письмо.")


@router.post("/generate", response_model=LandingDemoResponse)
async def generate_landing_demo(
    payload: LandingDemoRequest, request: Request, session: DbSession
) -> LandingDemoResponse:
    per_ip = settings.LANDING_DEMO_PER_IP_PER_HOUR
    if per_ip > 0 and not check_limit(
        f"landing_demo:{client_ip(request)}", window_sec=_HOUR, max_calls=per_ip
    ):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Превышен лимит демо-генераций. Зарегистрируйтесь, чтобы продолжить в сервисе.",
        )
    # Anonymous calls are not in the usage log, so the whole demo has a daily cap of its own
    per_day = settings.LANDING_DEMO_PER_DAY
    if per_day > 0 and not check_limit("landing_demo:all", window_sec=_DAY, max_calls=per_day):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Демо временно недоступно. Попробуйте позже.",
        )
    await ai_meter.check_service_budget()
    return await landing_demo_service.generate(session, payload.prompt, reasoning_effort=payload.reasoning_effort)
