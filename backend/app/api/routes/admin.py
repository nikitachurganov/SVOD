"""The administrator's pages: users, plan requests, the summary.

Every route here needs the administrator role. It is demanded for the whole router, so a route
added later cannot be left open by mistake, and it is read from the database on each request.
"""

import uuid
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, Query, Response

from app.api.routes.support import admin as support_router
from app.api.deps import AdminUser, DbSession, get_admin_user
from app.schemas.admin import (
    AdminApproveRequest,
    AdminGrantRequest,
    AdminTeamGrantRequest,
    AdminPlanRequest,
    AdminPlanRequestList,
    AdminRejectRequest,
    AdminTokenPackRequest,
    AdminResponsesPage,
    AdminStats,
    AdminSurveyItem,
    AdminUserDetail,
    AdminUserList,
    AdminUserPatch,
    DiagnosticReport,
    DiagnosticSurvey,
)
from app.schemas.survey import SurveyResponseDetail
from app.services import (
    admin_diagnostics,
    admin_export_service,
    admin_service,
    admin_survey_service,
    plan_request_service,
)

router = APIRouter(dependencies=[Depends(get_admin_user)])
router.include_router(support_router)


@router.get("/users", response_model=AdminUserList)
async def list_users(
    session: DbSession,
    q: str | None = Query(default=None, max_length=100),
    tier: Literal["free", "paid", "trial", "past_due"] | None = None,
    email_verified: bool | None = None,
    is_active: bool | None = None,
    role: Literal["user", "admin"] | None = None,
    deletion_requested: bool | None = None,
    created_survey: bool | None = None,
    used_ai: bool | None = None,
    sort: Literal["created_at", "last_login_at", "email", "name", "plan_ends_at"] = "created_at",
    direction: Literal["asc", "desc"] = "desc",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=admin_service.MAX_PAGE_SIZE),
) -> AdminUserList:
    return await admin_service.list_users(
        session,
        query=q,
        tier=tier,
        email_verified=email_verified,
        is_active=is_active,
        role=role,
        deletion_requested=deletion_requested,
        created_survey=created_survey,
        used_ai=used_ai,
        sort=sort,
        descending=direction == "desc",
        page=page,
        page_size=page_size,
    )


# Declared before ``/users/{user_id}`` so that "export.xlsx" is not taken for a user id
@router.get("/users/export.xlsx")
async def export_users(
    session: DbSession,
    q: str | None = Query(default=None, max_length=100),
    tier: Literal["free", "paid", "trial", "past_due"] | None = None,
    email_verified: bool | None = None,
    is_active: bool | None = None,
    role: Literal["user", "admin"] | None = None,
    deletion_requested: bool | None = None,
    created_survey: bool | None = None,
    used_ai: bool | None = None,
    sort: Literal["created_at", "last_login_at", "email", "name", "plan_ends_at"] = "created_at",
    direction: Literal["asc", "desc"] = "desc",
) -> Response:
    """Every person that matches the filters of the table, as an Excel file."""
    rows = await admin_service.export_users(
        session,
        query=q,
        tier=tier,
        email_verified=email_verified,
        is_active=is_active,
        role=role,
        deletion_requested=deletion_requested,
        created_survey=created_survey,
        used_ai=used_ai,
        sort=sort,
        descending=direction == "desc",
    )
    stamp = datetime.now(timezone(timedelta(hours=3))).strftime("%Y-%m-%d")
    return Response(
        content=admin_export_service.build_users_xlsx(rows),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="svod-users-{stamp}.xlsx"'},
    )


@router.get("/users/{user_id}", response_model=AdminUserDetail)
async def get_user(user_id: uuid.UUID, session: DbSession) -> AdminUserDetail:
    return await admin_service.get_user_detail(session, user_id)


@router.get("/users/{user_id}/diagnostics", response_model=list[DiagnosticSurvey])
async def diagnostic_surveys(
    user_id: uuid.UUID, session: DbSession, q: str = Query(default="", max_length=200),
) -> list[DiagnosticSurvey]:
    return await admin_diagnostics.list_surveys(session, user_id, q)


@router.post("/users/{user_id}/diagnostics/{survey_id}", response_model=DiagnosticReport)
async def run_diagnostics(
    user_id: uuid.UUID, survey_id: uuid.UUID, session: DbSession, admin: AdminUser,
) -> DiagnosticReport:
    report = await admin_diagnostics.run(session, admin, user_id, survey_id)
    await session.commit()
    return report


@router.get("/users/{user_id}/surveys", response_model=list[AdminSurveyItem])
async def list_user_surveys(user_id: uuid.UUID, session: DbSession) -> list[AdminSurveyItem]:
    """The surveys a person made, with how many responses each has."""
    return await admin_survey_service.list_user_surveys(session, user_id)


@router.get("/surveys/{survey_id}/responses", response_model=AdminResponsesPage)
async def list_survey_responses(
    survey_id: uuid.UUID,
    session: DbSession,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    flagged: bool | None = None,
) -> AdminResponsesPage:
    return await admin_survey_service.list_responses(
        session, survey_id, limit=limit, offset=offset, flagged=flagged
    )


@router.get("/surveys/{survey_id}/responses/{response_id}", response_model=SurveyResponseDetail)
async def get_survey_response(
    survey_id: uuid.UUID, response_id: uuid.UUID, session: DbSession
) -> SurveyResponseDetail:
    return await admin_survey_service.get_response(session, survey_id, response_id)


@router.patch("/users/{user_id}", response_model=AdminUserDetail)
async def update_user(
    user_id: uuid.UUID, payload: AdminUserPatch, session: DbSession, admin: AdminUser
) -> AdminUserDetail:
    await admin_service.update_user(session, admin, user_id, payload)
    if payload.role is not None or payload.is_active is False:
        from app.services.support_view import revoke
        await revoke(session,user_id)
    await session.commit()
    return await admin_service.get_user_detail(session, user_id)


@router.post("/users/{user_id}/subscription", response_model=AdminUserDetail)
async def grant_subscription(
    user_id: uuid.UUID, payload: AdminTeamGrantRequest | AdminGrantRequest, session: DbSession, admin: AdminUser
) -> AdminUserDetail:
    await admin_service.grant_plan(session, admin, user_id, payload)
    await session.commit()
    return await admin_service.get_user_detail(session, user_id)


@router.post("/users/{user_id}/token-pack", response_model=AdminUserDetail)
async def grant_token_pack(
    user_id: uuid.UUID, payload: AdminTokenPackRequest, session: DbSession, admin: AdminUser
) -> AdminUserDetail:
    """A block of Токены+ with its own expiry, given by hand."""
    await admin_service.grant_token_pack(session, admin, user_id, payload)
    await session.commit()
    return await admin_service.get_user_detail(session, user_id)


@router.delete("/users/{user_id}/subscription", response_model=AdminUserDetail)
async def revoke_subscription(
    user_id: uuid.UUID, session: DbSession, admin: AdminUser
) -> AdminUserDetail:
    await admin_service.revoke_plan(session, admin, user_id)
    await session.commit()
    return await admin_service.get_user_detail(session, user_id)


@router.get("/plan-requests", response_model=AdminPlanRequestList)
async def list_plan_requests(
    session: DbSession,
    request_id: uuid.UUID | None = None,
    status: Literal["pending", "approved", "rejected"] | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=admin_service.MAX_PAGE_SIZE),
) -> AdminPlanRequestList:
    return await admin_service.list_plan_requests(
        session, status_filter=status, page=page, page_size=page_size, **({'request_id': request_id} if request_id else {})
    )


@router.post("/plan-requests/{request_id}/approve", response_model=AdminPlanRequest)
async def approve_plan_request(
    request_id: uuid.UUID,
    payload: AdminApproveRequest,
    session: DbSession,
    admin: AdminUser,
    background_tasks: BackgroundTasks,
) -> AdminPlanRequest:
    decision = await plan_request_service.approve(
        session, request_id, admin, days=payload.days, note=payload.note
    )
    view = admin_service.plan_request_view(decision.request, decision.user)
    await session.commit()
    background_tasks.add_task(plan_request_service.tell_applicant, decision)
    return view


@router.post("/plan-requests/{request_id}/reject", response_model=AdminPlanRequest)
async def reject_plan_request(
    request_id: uuid.UUID,
    payload: AdminRejectRequest,
    session: DbSession,
    admin: AdminUser,
    background_tasks: BackgroundTasks,
) -> AdminPlanRequest:
    decision = await plan_request_service.reject(session, request_id, admin, reason=payload.reason)
    view = admin_service.plan_request_view(decision.request, decision.user)
    await session.commit()
    background_tasks.add_task(plan_request_service.tell_applicant, decision)
    return view


@router.get("/stats", response_model=AdminStats)
async def get_stats(session: DbSession) -> AdminStats:
    return await admin_service.get_stats(session)
