"""Admin-only probes. No credentials, answer bodies or exception text leave the service."""

import logging
import uuid
from collections.abc import Awaitable, Callable
from datetime import datetime, timezone
from time import perf_counter

from fastapi import HTTPException
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.constants.billing_plans import PLAN_PACK
from app.models.user import User
from app.repositories import admin_repository, billing_repository
from app.schemas.admin import AdminEvent, DiagnosticCheck, DiagnosticReport, DiagnosticSurvey
from app.services import billing_guard, survey_service

logger = logging.getLogger(__name__)


async def list_surveys(session: AsyncSession, user_id: uuid.UUID, query: str) -> list[DiagnosticSurvey]:
    rows = await admin_repository.diagnostic_surveys(session, user_id, query=query)
    return [DiagnosticSurvey.model_validate(row) for row in rows]


async def run(
    session: AsyncSession, admin: User, user_id: uuid.UUID, survey_id: uuid.UUID,
) -> DiagnosticReport:
    logger.warning("diagnostics actor=%s user=%s survey=%s", admin.id, user_id, survey_id)
    user = await admin_repository.get_user(session, user_id)
    rows = await admin_repository.diagnostic_surveys(session, user_id, survey_id=survey_id)
    if user is None or not rows:
        raise HTTPException(404, "Опрос недоступен пользователю. Обновите список.")
    survey = DiagnosticSurvey.model_validate(rows[0])
    org_id = rows[0]["organization_id"]
    report = DiagnosticReport(survey=survey, checked_at=datetime.now(timezone.utc), checks=[])

    async def probe(key: str, action: Callable[[], Awaitable[str]]) -> bool:
        start = perf_counter()
        try:
            # Legacy billing can initialise a subscription or advance a free window on read.
            # Discard even successful side effects and isolate failed DB queries.
            savepoint = await session.begin_nested()
            try:
                message = await action()
            finally:
                await savepoint.rollback()
            outcome = "ok"
        except HTTPException as exc:
            outcome = "blocked" if exc.status_code in (401, 402, 403, 404) else "error"
            message = {
                401: "Аккаунт отключён.",
                402: "Ограничение тарифа.",
                403: "Недостаточно прав в команде.",
                404: "Опрос недоступен.",
            }.get(exc.status_code, f"Ошибка HTTP {exc.status_code}.")
        except Exception as exc:
            outcome = "error"
            if isinstance(exc, TimeoutError):
                message = "Сервер не успел завершить проверку."
            elif isinstance(exc, (ValueError, TypeError)):
                message = "Ошибка обработки данных. Проверьте формат вопросов и ответов."
            else:
                message = "Ошибка сервера. Проверьте журнал API по ID опроса и времени проверки."
            logger.error("diagnostics survey=%s step=%s error=%s", survey.id, key, type(exc).__name__)
        report.checks.append(DiagnosticCheck(
            key=key, status=outcome, message=message, elapsed_ms=round((perf_counter() - start) * 1000),
        ))
        return outcome == "ok"

    async def access() -> str:
        if not user.is_active:
            raise HTTPException(401)
        detail = await survey_service.get_survey(session, user, str(survey.id), organization_id=org_id)
        return f"Опрос доступен. Вопросов — {detail.questions_count}."

    async def responses() -> str:
        page = await survey_service.list_responses(
            session, user, str(survey.id), limit=20, offset=0, organization_id=org_id,
        )
        return f"Всего ответов — {page.total}. С замечаниями — {page.flagged}."

    async def analytics() -> str:
        results = await survey_service.get_results(
            session, user, str(survey.id), exclude_flagged=True, organization_id=org_id,
        )
        # Exercise strict JSON encoding as well as aggregation, without returning the payload.
        JSONResponse(results.model_dump(mode="json"))
        return f"В расчёте — {results.used} из {results.total}. Исключено — {results.excluded}."

    async def csv_export() -> str:
        # Exercise the same membership, billing, row selection and encoding as the download.
        await survey_service.export_responses_csv(session, user, str(survey.id), organization_id=org_id)
        ent = await billing_guard.entitlements(session, user, org_id)
        if not ent.billing_enabled:
            return "Файл CSV сформирован без ограничений тарифа."
        plan = "Разовый пакет" if ent.plan.code == PLAN_PACK else f"Тариф «{ent.plan.title}»"
        return f"Файл CSV сформирован. {plan}."

    if await probe("access", access):
        await probe("responses", responses)
        await probe("analytics", analytics)
        await probe("csv", csv_export)

    # Don't create a subscription just to populate its journal.
    sub = await billing_repository.get_subscription(session, user_id)
    if sub is not None:
        event = await billing_repository.add_event(
            session, subscription_id=sub.id, actor_user_id=admin.id, kind="survey_diagnostics",
            payload={"survey_id": str(survey.id), "checks": {c.key: c.status for c in report.checks}},
        )
        report.event = AdminEvent(
            id=event.id, kind=event.kind, payload=event.payload, actor_user_id=admin.id,
            actor_email=admin.email, created_at=event.created_at,
        )
    return report
