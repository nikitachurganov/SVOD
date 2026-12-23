"""What the administrator sees of the surveys of a person and the responses that came in.

Reading only. The checks of the team (member, role) are not made here: the whole router demands the
administrator role. The views are the ones the owner of the survey sees, so nothing is shown to the
administrator that the team does not already have.
"""

from __future__ import annotations

import uuid

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.survey import Survey
from app.repositories import admin_repository, survey_repository
from app.schemas.admin import AdminResponseItem, AdminResponsesPage, AdminSurveyItem
from app.schemas.survey import SurveyResponseDetail
from app.services import respondent_key, survey_methodology_service, survey_service

SURVEYS_SHOWN = 200


def _item(row: admin_repository.SurveyOfAuthor) -> AdminSurveyItem:
    survey = row.survey
    labels = [
        str(field.get("label") or "Без названия")
        for field in survey_methodology_service.iter_leaf_fields(survey.pages)
    ]
    return AdminSurveyItem(
        id=survey.id,
        name=survey.name,
        status=survey.status,
        team_id=survey.organization_id,
        team_name=survey.organization.name if survey.organization is not None else "",
        project_name=survey.project.name if survey.project is not None else "",
        anonymous=survey.anonymous,
        questions_count=len(labels),
        question_labels=labels,
        responses_count=row.responses,
        locked_count=row.locked,
        demo_count=row.demo,
        identified_count=row.identified,
        respondents_count=row.respondents,
        last_response_at=row.last_response_at,
        created_at=survey.created_at,
    )


async def list_user_surveys(session: AsyncSession, user_id: uuid.UUID) -> list[AdminSurveyItem]:
    rows = await admin_repository.surveys_of_author(session, user_id, limit=SURVEYS_SHOWN)
    return [_item(row) for row in rows]


async def _require_survey(session: AsyncSession, survey_id: uuid.UUID) -> Survey:
    survey = await survey_repository.get_by_id(session, survey_id)
    if survey is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "survey_not_found", "message": "Опрос не найден"},
        )
    return survey


async def list_responses(
    session: AsyncSession,
    survey_id: uuid.UUID,
    *,
    limit: int,
    offset: int,
    flagged: bool | None,
) -> AdminResponsesPage:
    survey = await _require_survey(session, survey_id)
    rows, total = await survey_repository.list_numbered_responses(
        session, survey.id, limit=limit, offset=offset, flagged=flagged, newest_first=True
    )
    keys = sorted({r.respondent_key for r, _ in rows if r.respondent_key})
    activity = await admin_repository.respondent_activity(session, survey.id, keys)
    identified, respondents = await admin_repository.respondent_summary(session, survey.id)
    items = []
    for r, number in rows:
        repeats, other = activity.get(r.respondent_key or "", (0, 0))
        items.append(
            AdminResponseItem(
                **survey_service.response_item(survey, r, number).model_dump(),
                respondent_code=respondent_key.code_of(r.respondent_key),
                repeats_in_survey=repeats,
                other_surveys=other,
            )
        )
    return AdminResponsesPage(
        total=total,
        flagged=await survey_repository.count_responses(session, survey.id, flagged_only=True),
        identified=identified,
        respondents=respondents,
        items=items,
    )


async def get_response(
    session: AsyncSession, survey_id: uuid.UUID, response_id: uuid.UUID
) -> SurveyResponseDetail:
    survey = await _require_survey(session, survey_id)
    return await survey_service.response_detail(session, survey, str(response_id))
