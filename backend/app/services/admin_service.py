"""What the administrator sees and does with accounts.

Reading never writes: a person without a subscription row is shown on the free plan without
creating the row. Changes do not commit; the route owns the transaction.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.constants.billing_plans import (
    INTERVAL_NONE,
    INTERVAL_YEAR,
    LIMIT_FIELDS,
    METRIC_AI_TOKENS,
    METRIC_RESPONSES,
    PERIOD_DAYS,
    PLAN_START,
    STATUS_ACTIVE,
    TEAM_FREE_TOKENS,
    TEAM_PLANS,
    Plan,
    get_plan,
)
from app.constants.roles import ROLE_ADMIN
from app.core.config import settings
from app.models.plan_request import PlanRequest
from app.models.subscription import Subscription
from app.models.token_grant import GRANT_BONUS, TokenGrant
from app.models.user import User
from app.repositories import (
    admin_repository,
    billing_repository,
    payment_repository,
    plan_request_repository,
    survey_repository,
    token_grant_repository,
)
from app.models.user_onboarding import UserOnboarding
from app.schemas.admin import (
    AdminAiLogRow,
    AdminEvent,
    AdminGrantRequest,
    AdminLimits,
    AdminOnboarding,
    AdminPayment,
    AdminPeriodCounts,
    AdminPlanRequest,
    AdminPlanRequestList,
    AdminPoint,
    AdminStats,
    AdminSubscription,
    AdminTeamBalance,
    AdminTeamGrantRequest,
    AdminTierStats,
    AdminTokenPackRequest,
    AdminUsage,
    AdminUserDetail,
    AdminUserDynamics,
    AdminUserList,
    AdminUserPatch,
    AdminUserRow,
    AdminUserStats,
    AdminUserTeam,
)
from app.schemas.billing import UsageMetric
from app.services import billing_service, team_billing_service
from app.services import subscription_lifecycle_service as lifecycle

EVENT_ACCOUNT_BLOCKED = "account_blocked"
EVENT_ACCOUNT_UNBLOCKED = "account_unblocked"
EVENT_AI_DISABLED = "ai_disabled"
EVENT_AI_ENABLED = "ai_enabled"
EVENT_ROLE_GRANTED = "admin_role_granted"
EVENT_ROLE_REMOVED = "admin_role_removed"
EVENT_REVOKED = "admin_revoked"
EVENT_TOKEN_PACK_GRANTED = "token_pack_granted"

REASON_REVOKED = "admin_revoked"

EVENTS_SHOWN = 50
AI_LOG_SHOWN = 50
REQUESTS_SHOWN = 20
PAYMENTS_SHOWN = 20
MAX_PAGE_SIZE = 100
# The Excel export takes every person that matches the filters, up to this many
MAX_EXPORT_ROWS = 50_000
EXPORT_CHUNK = 1_000
# The periods of the summary page's charts, and the clock their days are counted by
DYNAMICS_DAYS = (1, 7, 30)
MOSCOW = timezone(timedelta(hours=3))


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _error(status_code: int, code: str, message: str | None = None) -> HTTPException:
    detail: dict[str, str] = {"code": code}
    if message:
        detail["message"] = message
    return HTTPException(status_code=status_code, detail=detail)


def _free_subscription(now: datetime) -> Subscription:
    """The free plan of a person who has no subscription row yet; never added to the session."""
    return Subscription(
        plan_code=PLAN_START,
        status=STATUS_ACTIVE,
        billing_interval=INTERVAL_NONE,
        current_period_start=now,
        current_period_end=now + timedelta(days=PERIOD_DAYS),
        cancel_at_period_end=False,
    )


def _entitlements(sub: Subscription | None, now: datetime) -> billing_service.Entitlements:
    return billing_service.resolve_entitlements(
        sub or _free_subscription(now), now, settings.BILLING_PAST_DUE_GRACE_DAYS
    )


def _team_model_on() -> bool:
    return settings.BILLING_ENABLED and settings.TEAM_BILLING_ENABLED


def _balance_fields(team: admin_repository.TeamOfUser, user_id: uuid.UUID, now: datetime) -> dict:
    """The balances a team keeps at ``now``, as the fields both the table and the card show."""
    state = team_billing_service.state_of(team.billing, team.created_at, now)
    return dict(
        id=team.id,
        name=team.name,
        role=team.role_tag,
        is_owner=team.owner_user_id == user_id,
        ai_mode=state.ai_mode,
        plan_code=state.plan.code if state.plan else None,
        plan_title=state.plan.title if state.plan else None,
        plan_ends_at=state.period_end,
        plan_tokens=state.plan_tokens,
        plan_quota=state.plan.quota_tokens if state.plan else 0,
        purchased_tokens=state.purchased_tokens,
        free_tokens=state.free_tokens,
        free_quota=TEAM_FREE_TOKENS,
        free_resets_at=state.free_cycle_end,
    )


async def _team_balances(
    session: AsyncSession, user_ids: list[uuid.UUID], now: datetime
) -> dict[uuid.UUID, list[AdminTeamBalance]]:
    """In the team model the tokens come out of the balances of the team, never out of a personal
    counter (which stays at zero), so the table shows the teams of each person with their balances.
    Empty while the model is off; a person with no team has no entry."""
    if not _team_model_on():
        return {}
    found = await admin_repository.teams_of_users(session, user_ids)
    return {
        user_id: [AdminTeamBalance(**_balance_fields(team, user_id, now)) for team in teams]
        for user_id, teams in found.items()
    }


async def _user_teams(
    session: AsyncSession, user_id: uuid.UUID, now: datetime
) -> list[AdminUserTeam]:
    """Every team of the person with the tokens it keeps and how much of them the person spent."""
    if not _team_model_on():
        return []
    teams = (await admin_repository.teams_of_users(session, [user_id])).get(user_id, [])
    org_ids = [team.id for team in teams]
    since = now - timedelta(days=30)
    spent = await admin_repository.charged_tokens_by_team(session, org_ids, since=since)
    own = await admin_repository.charged_tokens_by_team(
        session, org_ids, since=since, user_id=user_id
    )
    return [
        AdminUserTeam(
            **_balance_fields(team, user_id, now),
            members_count=team.members_count,
            spent_30d=spent.get(team.id, 0),
            user_spent_30d=own.get(team.id, 0),
            member_cap=team.member_cap,
            created_at=team.created_at,
        )
        for team in teams
    ]


def _row(
    user: User,
    ent: billing_service.Entitlements,
    *,
    ai_used: int,
    surveys: int,
    responses: int,
    teams: list[AdminTeamBalance] | None = None,
    created_survey: bool = False,
    used_ai: bool = False,
    onboarding: UserOnboarding | None = None,
) -> AdminUserRow:
    teams = teams or []
    owned = [team for team in teams if team.is_owner]
    plan_code, plan_title = ent.plan.code, ent.plan.title
    plan_end = ent.period_end if plan_code != PLAN_START else None
    subscription_status = ent.status
    if _team_model_on():
        # A single summary for sorting and export. The card lists each owned team separately.
        running = max((t for t in owned if t.plan_code and t.plan_ends_at), key=lambda t: t.plan_ends_at, default=None)
        plan_code = running.plan_code if running else PLAN_START
        plan_title = running.plan_title if running else get_plan(PLAN_START).title
        plan_end = running.plan_ends_at if running else None
        subscription_status = STATUS_ACTIVE
    # Without a team of their own the personal numbers stay; with teams the totals are over the owned ones
    if owned:
        ai_used = sum(team.free_quota - team.free_tokens for team in owned)
        ai_max = sum(team.free_quota for team in owned)
        ai_extra = sum(team.plan_tokens + team.purchased_tokens for team in owned)
    else:
        ai_max = ent.plan.ai_tokens_per_period
        ai_extra = 0
    return AdminUserRow(
        id=user.id,
        first_name=user.first_name,
        last_name=user.last_name,
        middle_name=user.middle_name,
        email=user.email,
        phone_number=user.phone_number,
        email_verified=user.email_verified_at is not None,
        created_at=user.created_at,
        last_login_at=user.last_login_at,
        is_active=user.is_active,
        ai_enabled=user.ai_enabled,
        role=user.role,
        plan_code=plan_code,
        plan_title=plan_title,
        subscription_status=subscription_status,
        plan_ends_at=plan_end,
        ai_tokens_used=ai_used,
        ai_tokens_max=ai_max,
        ai_extra_tokens=ai_extra,
        teams=teams,
        surveys_count=surveys,
        responses_count=responses,
        deletion_requested_at=user.deletion_requested_at,
        created_survey=created_survey,
        used_ai=used_ai,
        onboarding=_onboarding(onboarding),
    )


def _onboarding(row: UserOnboarding | None) -> AdminOnboarding | None:
    if row is None:
        return None
    return AdminOnboarding(
        occupation=row.occupation,
        occupation_other=row.occupation_other,
        purposes=list(row.purposes or []),
        purpose_other=row.purpose_other,
        source=row.source,
        source_other=row.source_other,
        completed_at=row.survey_completed_at,
    )


async def _table_rows(
    session: AsyncSession, rows: list[tuple[User, Subscription | None]], now: datetime
) -> list[AdminUserRow]:
    """The table lines of the people found, with the numbers read for all of them at once."""
    ids = [user.id for user, _ in rows]
    entitlements = {user.id: _entitlements(sub, now) for user, sub in rows}
    used = await admin_repository.usage_by_user(
        session,
        {user.id: entitlements[user.id].ai_window_start for user, sub in rows if sub is not None},
        METRIC_AI_TOKENS,
    )
    surveys = await admin_repository.survey_counts_by_owner(session, ids)
    responses = await admin_repository.response_counts_by_owner(session, ids)
    teams = await _team_balances(session, ids, now)
    authors = await admin_repository.survey_authors(session, ids)
    ai_users = await admin_repository.ai_users(session, ids)
    answers = await admin_repository.onboarding_by_user(session, ids)
    return [
        _row(
            user,
            entitlements[user.id],
            ai_used=used.get(user.id, 0),
            surveys=surveys.get(user.id, 0),
            responses=responses.get(user.id, 0),
            teams=teams.get(user.id),
            created_survey=user.id in authors,
            used_ai=user.id in ai_users,
            onboarding=answers.get(user.id),
        )
        for user, _ in rows
    ]


async def list_users(
    session: AsyncSession,
    *,
    query: str | None,
    tier: str | None,
    email_verified: bool | None,
    is_active: bool | None,
    role: str | None,
    deletion_requested: bool | None,
    sort: str,
    descending: bool,
    page: int,
    page_size: int,
    created_survey: bool | None = None,
    used_ai: bool | None = None,
) -> AdminUserList:
    now = _now()
    page = max(page, 1)
    page_size = min(max(page_size, 1), MAX_PAGE_SIZE)
    rows, total = await admin_repository.list_users(
        session,
        now=now,
        grace_days=settings.BILLING_PAST_DUE_GRACE_DAYS,
        query=query.strip() if query else None,
        tier=tier,
        email_verified=email_verified,
        is_active=is_active,
        role=role,
        deletion_requested=deletion_requested,
        sort=sort,
        descending=descending,
        offset=(page - 1) * page_size,
        limit=page_size,
        team_model=_team_model_on(),
        created_survey=created_survey,
        used_ai=used_ai,
    )
    return AdminUserList(
        items=await _table_rows(session, rows, now),
        total=total,
        page=page,
        page_size=page_size,
    )


async def export_users(
    session: AsyncSession,
    *,
    query: str | None,
    tier: str | None,
    email_verified: bool | None,
    is_active: bool | None,
    role: str | None,
    deletion_requested: bool | None,
    sort: str,
    descending: bool,
    created_survey: bool | None = None,
    used_ai: bool | None = None,
) -> list[AdminUserRow]:
    """Every person that matches the filters of the table, in its order, for the Excel file."""
    now = _now()
    rows, _ = await admin_repository.list_users(
        session,
        now=now,
        grace_days=settings.BILLING_PAST_DUE_GRACE_DAYS,
        query=query.strip() if query else None,
        tier=tier,
        email_verified=email_verified,
        is_active=is_active,
        role=role,
        deletion_requested=deletion_requested,
        sort=sort,
        descending=descending,
        offset=0,
        limit=MAX_EXPORT_ROWS,
        team_model=_team_model_on(),
        created_survey=created_survey,
        used_ai=used_ai,
    )
    # The numbers are read with IN (...) lists: in chunks, to stay far below the limit of query parameters
    lines: list[AdminUserRow] = []
    for start in range(0, len(rows), EXPORT_CHUNK):
        lines.extend(await _table_rows(session, rows[start : start + EXPORT_CHUNK], now))
    return lines


def _limits(plan: Plan) -> AdminLimits:
    return AdminLimits(
        max_active_surveys=plan.max_active_surveys,
        max_projects=plan.max_projects,
        max_questions=plan.max_questions,
        responses_per_period=plan.responses_per_period,
        max_analyzed_responses=plan.max_analyzed_responses,
        ai_tokens_per_period=plan.ai_tokens_per_period,
    )


def plan_request_view(request: PlanRequest, user: User) -> AdminPlanRequest:
    name = " ".join(part for part in (user.last_name, user.first_name, user.middle_name) if part)
    return AdminPlanRequest(
        assignee_id=getattr(request, 'assignee_id', None),
        id=request.id,
        user_id=request.user_id,
        user_email=user.email,
        user_name=name,
        plan_code=request.plan_code,
        billing_interval=request.billing_interval,
        contact=request.contact,
        comment=request.comment,
        status=request.status,
        created_at=request.created_at,
        processed_at=request.processed_at,
        decision_note=request.decision_note,
    )


async def _require_user(session: AsyncSession, user_id: uuid.UUID) -> User:
    user = await admin_repository.get_user(session, user_id)
    if user is None:
        raise _error(status.HTTP_404_NOT_FOUND, "user_not_found", "Пользователь не найден")
    return user


async def get_user_detail(session: AsyncSession, user_id: uuid.UUID) -> AdminUserDetail:
    user = await _require_user(session, user_id)
    now = _now()
    sub = await billing_repository.get_subscription(session, user_id)
    ent = _entitlements(sub, now)
    counters = (
        await billing_repository.get_usage(session, user_id, ent.period_start) if sub else {}
    )
    ai_counters = (
        await billing_repository.get_usage(session, user_id, ent.ai_window_start) if sub else {}
    )
    surveys = (await admin_repository.survey_counts_by_owner(session, [user_id])).get(user_id, 0)
    responses = (await admin_repository.response_counts_by_owner(session, [user_id])).get(
        user_id, 0
    )
    cost = await billing_repository.sum_ai_cost_usd(
        session, since=now - timedelta(days=30), user_id=user_id
    )

    events = (
        await billing_repository.list_events(session, sub.id, limit=EVENTS_SHOWN) if sub else []
    )
    actors = await admin_repository.emails_by_id(
        session, {event.actor_user_id for event in events if event.actor_user_id}
    )
    log = await admin_repository.list_ai_usage(session, user_id, limit=AI_LOG_SHOWN)
    requests = await plan_request_repository.list_for_user(session, user_id, limit=REQUESTS_SHOWN)
    payments = await payment_repository.list_for_user(session, user_id, limit=PAYMENTS_SHOWN)

    plan = ent.plan
    ai_used = ai_counters.get(METRIC_AI_TOKENS, 0)
    teams = await _user_teams(session, user_id, now)
    owned = [team for team in teams if team.is_owner]
    extra_tokens = (
        sum(team.plan_tokens + team.purchased_tokens for team in owned)
        if owned
        else await token_grant_repository.remaining(session, user_id, now)
    )
    renewals = [team.free_resets_at for team in owned if team.free_resets_at is not None]
    user_row = _row(
        user,
        ent,
        ai_used=ai_used,
        surveys=surveys,
        responses=responses,
        teams=teams,
        created_survey=bool(await admin_repository.survey_authors(session, [user_id])),
        used_ai=bool(await admin_repository.ai_users(session, [user_id])),
        onboarding=(await admin_repository.onboarding_by_user(session, [user_id])).get(user_id),
    )
    return AdminUserDetail(
        user=user_row,
        team_plans=[o for o in team_billing_service.offers() if o.kind in TEAM_PLANS] if _team_model_on() else [],
        subscription=AdminSubscription(
            plan_code=plan.code,
            plan_title=plan.title,
            status=ent.status,
            billing_interval=ent.billing_interval,
            current_period_start=ent.period_start,
            current_period_end=ent.period_end,
            trial_ends_at=ent.trial_ends_at,
            trial_used=ent.trial_used,
            cancel_at_period_end=ent.cancel_at_period_end,
            limit_overrides=(sub.limit_overrides or None) if sub else None,
            limits=_limits(plan),
            seats=ent.seats,
            kit_extra_seats=sub.kit_extra_seats if sub else 2,
            first_paid_at=sub.first_paid_at if sub else None,
            seat_window_ends_at=sub.seat_window_ends_at if sub else None,
        ),
        teams=teams,
        usage=AdminUsage(
            ai_tokens=UsageMetric(
                used=user_row.ai_tokens_used,
                max=user_row.ai_tokens_max,
                resets_at=min(renewals) if renewals else ent.ai_window_end,
            ),
            responses=UsageMetric(
                used=counters.get(METRIC_RESPONSES, 0), max=plan.responses_per_period
            ),
            active_surveys=UsageMetric(
                used=await survey_repository.count_open_surveys_for_owner(session, user_id),
                max=plan.max_active_surveys,
            ),
            projects=UsageMetric(
                used=await survey_repository.count_projects_for_owner(session, user_id),
                max=plan.max_projects,
            ),
            locked_responses=await survey_repository.count_locked_for_owner(session, user_id),
            ai_extra_tokens=extra_tokens,
            ai_cost_usd_30d=float(cost),
        ),
        events=[
            AdminEvent(
                id=event.id,
                kind=event.kind,
                payload=event.payload,
                actor_user_id=event.actor_user_id,
                actor_email=actors.get(event.actor_user_id) if event.actor_user_id else None,
                created_at=event.created_at,
            )
            for event in events
        ],
        ai_usage=[
            AdminAiLogRow(
                id=row.id,
                action=row.action,
                calls=row.calls,
                model=row.model,
                prompt_tokens=row.prompt_tokens,
                completion_tokens=row.completion_tokens,
                cost_usd=float(row.cost_usd) if row.cost_usd is not None else None,
                status=row.status,
                survey_id=row.survey_id,
                created_at=row.created_at,
            )
            for row in log
        ],
        plan_requests=[plan_request_view(request, user) for request in requests],
        payments=[
            AdminPayment(
                id=payment.id,
                term=payment.term,
                amount_kopecks=payment.amount_kopecks,
                status=payment.status,
                provider_payment_id=payment.provider_payment_id,
                created_at=payment.created_at,
                paid_at=payment.paid_at,
                refunded_kopecks=payment.refunded_kopecks,
                failure_reason=payment.failure_reason,
                is_test=payment.is_test,
            )
            for payment in payments
        ],
    )


async def update_user(
    session: AsyncSession, admin: User, user_id: uuid.UUID, patch: AdminUserPatch
) -> User:
    """Block or unblock an account, switch AI on or off, give or take the administrator role.

    Every change is journaled.
    """
    target = await _require_user(session, user_id)
    now = _now()
    changes: list[str] = []

    if patch.is_active is not None and patch.is_active != target.is_active:
        if not patch.is_active:
            if target.id == admin.id:
                raise _error(
                    status.HTTP_409_CONFLICT, "cannot_block_self", "Нельзя заблокировать себя"
                )
            if (
                target.role == ROLE_ADMIN
                and await admin_repository.count_other_active_admins(
                    session, ROLE_ADMIN, target.id
                )
                == 0
            ):
                raise _error(
                    status.HTTP_409_CONFLICT,
                    "last_admin",
                    "Нельзя заблокировать последнего администратора",
                )
        target.is_active = patch.is_active
        changes.append(EVENT_ACCOUNT_UNBLOCKED if patch.is_active else EVENT_ACCOUNT_BLOCKED)

    if patch.ai_enabled is not None and patch.ai_enabled != target.ai_enabled:
        target.ai_enabled = patch.ai_enabled
        changes.append(EVENT_AI_ENABLED if patch.ai_enabled else EVENT_AI_DISABLED)

    if patch.role is not None and patch.role != target.role:
        if patch.role != ROLE_ADMIN:
            if target.id == admin.id:
                raise _error(
                    status.HTTP_409_CONFLICT,
                    "cannot_demote_self",
                    "Нельзя снять права администратора с себя",
                )
            if (
                await admin_repository.count_other_active_admins(session, ROLE_ADMIN, target.id)
                == 0
            ):
                raise _error(
                    status.HTTP_409_CONFLICT,
                    "last_admin",
                    "Нельзя снять права у последнего администратора",
                )
        target.role = patch.role
        changes.append(EVENT_ROLE_GRANTED if patch.role == ROLE_ADMIN else EVENT_ROLE_REMOVED)

    if changes:
        await session.flush()
        sub = await billing_service.ensure_subscription(session, target.id, now)
        for kind in changes:
            await billing_repository.add_event(
                session, subscription_id=sub.id, kind=kind, payload=None, actor_user_id=admin.id
            )
    return target


def _check_overrides(overrides: dict[str, int] | None) -> None:
    if not overrides:
        return
    for key, value in overrides.items():
        if key not in LIMIT_FIELDS:
            raise _error(
                status.HTTP_422_UNPROCESSABLE_ENTITY, "invalid_limit", f"Неизвестный лимит: {key}"
            )
        if value < 0:
            raise _error(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                "invalid_limit",
                f"Лимит «{key}» не может быть отрицательным",
            )


async def _grant_team_plan(
    session: AsyncSession, admin: User, target: User, payload: AdminTeamGrantRequest
) -> team_billing_service.TeamState:
    if not _team_model_on():
        raise _error(409, "team_billing_disabled", "Командные тарифы отключены.")
    team = await admin_repository.lock_owned_team(session, target.id, payload.organization_id)
    if team is None:
        raise _error(404, "team_not_owned", "Пользователь не владеет этой командой. Обновите карточку.")
    now = _now()
    current = await team_billing_service.get_state(session, team.id, now)
    if current.period_end != payload.expected_period_end:
        raise _error(409, "team_plan_changed", "Срок тарифа изменился. Откройте карточку заново.")
    try:
        state = await team_billing_service.grant(session, team.id, payload.plan, now, term=payload.term)
    except ValueError as exc:
        raise _error(409, "team_plan_conflict", "У команды уже действует другой тариф.") from exc

    # Keep the action in the owner's event history without granting a personal paid subscription.
    sub = await billing_service.ensure_subscription(session, target.id, now)
    await billing_repository.add_event(
        session, subscription_id=sub.id, actor_user_id=admin.id, kind="team_plan_granted",
        payload={
            "organization_id": str(team.id), "team_name": team.name, "plan": payload.plan,
            "term": payload.term, "until": state.period_end.isoformat(), "note": payload.note or None,
        },
    )
    return state


async def grant_plan(
    session: AsyncSession, admin: User, user_id: uuid.UUID, payload: AdminGrantRequest | AdminTeamGrantRequest
) -> Subscription | team_billing_service.TeamState:
    """Give a paid plan by hand, the same way the command line does."""
    target = await _require_user(session, user_id)
    if isinstance(payload, AdminTeamGrantRequest):
        return await _grant_team_plan(session, admin, target, payload)
    if _team_model_on():
        raise _error(422, "team_required", "Обновите карточку и выберите команду и тариф Plus или Pro.")
    _check_overrides(payload.limit_overrides)
    until = payload.until
    if until is not None and until.tzinfo is None:
        until = until.replace(tzinfo=timezone.utc)
    try:
        return await lifecycle.grant(
            session,
            target.id,
            payload.plan,
            days=payload.days,
            until=until,
            actor_user_id=admin.id,
            note=payload.note,
            limit_overrides=payload.limit_overrides,
            seats=payload.seats,
        )
    except ValueError as exc:
        raise _error(status.HTTP_422_UNPROCESSABLE_ENTITY, "grant_failed", str(exc)) from exc


async def grant_token_pack(
    session: AsyncSession, admin: User, user_id: uuid.UUID, payload: AdminTokenPackRequest
) -> TokenGrant:
    """Give a block of Токены+ by hand (a pack paid by invoice, a gift, a compensation)."""
    target = await _require_user(session, user_id)
    now = _now()
    block = await token_grant_repository.add(
        session,
        TokenGrant(
            user_id=target.id,
            kind=GRANT_BONUS,
            amount=payload.tokens,
            expires_at=now + timedelta(days=payload.days),
            created_at=now,
        ),
    )
    sub = await billing_service.ensure_subscription(session, target.id, now)
    await billing_repository.add_event(
        session,
        subscription_id=sub.id,
        kind=EVENT_TOKEN_PACK_GRANTED,
        payload={"tokens": payload.tokens, "days": payload.days, "note": payload.note},
        actor_user_id=admin.id,
    )
    return block


async def revoke_plan(session: AsyncSession, admin: User, user_id: uuid.UUID) -> Subscription:
    """Take the paid plan away now: the person goes back to the free plan at once."""
    target = await _require_user(session, user_id)
    now = _now()
    sub = await billing_repository.get_subscription(session, target.id)
    if sub is None or sub.plan_code == PLAN_START:
        raise _error(
            status.HTTP_409_CONFLICT, "nothing_to_revoke", "У пользователя нет платного тарифа"
        )
    if target.deletion_requested_at is not None:
        # The scheduled deletion waits for the paid period to end; ending it now would delete the account
        raise _error(
            status.HTTP_409_CONFLICT,
            "deletion_scheduled",
            "Аккаунт запланирован к удалению по окончании тарифа: снятие тарифа удалит его",
        )
    from_plan = sub.plan_code
    if sub.current_period_end > now:
        # The free window starts where the paid access ended, which is now
        sub.current_period_end = now
    closed = await lifecycle.expire_subscription(session, sub, now, REASON_REVOKED)
    await billing_repository.add_event(
        session,
        subscription_id=sub.id,
        kind=EVENT_REVOKED,
        payload={"from_plan": from_plan, "closed_surveys": closed},
        actor_user_id=admin.id,
    )
    return sub


async def list_plan_requests(
    session: AsyncSession, *, status_filter: str | None, page: int, page_size: int, request_id: uuid.UUID | None = None
) -> AdminPlanRequestList:
    page = max(page, 1)
    page_size = min(max(page_size, 1), MAX_PAGE_SIZE)
    rows, total = await plan_request_repository.list_requests(
        session, status=status_filter, offset=(page - 1) * page_size, limit=page_size, **({'request_id': request_id} if request_id else {})
    )
    return AdminPlanRequestList(
        items=[plan_request_view(request, user) for request, user in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


def _monthly_kopecks(plan_code: str, interval: str, count: int) -> int:
    plan = get_plan(plan_code)
    if interval == INTERVAL_YEAR:
        return plan.price_year_kopecks // 12 * count
    return plan.price_month_kopecks * count


def _points(
    events: admin_repository.UserEvents,
    *,
    start: datetime,
    step: timedelta,
    now: datetime,
    total_before: int,
    journal_start: datetime | None,
) -> list[AdminPoint]:
    """The period cut into steps that have begun by now."""
    points: list[AdminPoint] = []
    total, at = total_before, start
    while at <= now:
        end = at + step
        new = sum(1 for moment in events.created if at <= moment < end)
        total += new
        logins = None
        if journal_start is not None and journal_start < end:
            logins = len({who for who, moment in events.logins if at <= moment < end})
        points.append(
            AdminPoint(
                at=at,
                total=total,
                new=new,
                verified=sum(1 for moment in events.verified if at <= moment < end),
                logins=logins,
            )
        )
        at = end
    return points


async def user_dynamics(
    session: AsyncSession, now: datetime, journal_start: datetime | None
) -> list[AdminUserDynamics]:
    """Each period as a line, with its figures beside those of the period just before it.

    A period is whole Moscow days ending today, so "1 day" is today so far, drawn by hours.
    """
    today = now.astimezone(MOSCOW).replace(hour=0, minute=0, second=0, microsecond=0)
    events = await admin_repository.user_events(
        session, since=today - timedelta(days=max(DYNAMICS_DAYS) - 1)
    )

    result = []
    for days in DYNAMICS_DAYS:
        current_from = today - timedelta(days=days - 1)
        previous_from = current_from - timedelta(days=days)

        current = await admin_repository.period_counts(session, start=current_from, end=now)
        previous = await admin_repository.period_counts(session, start=previous_from, end=current_from)
        previous_logins = None
        if journal_start is not None and journal_start <= previous_from:
            previous_logins = await admin_repository.count_logged_in(
                session, start=previous_from, end=current_from
            )

        result.append(
            AdminUserDynamics(
                days=days,
                current=AdminPeriodCounts(
                    date_from=current_from.date(),
                    date_to=today.date(),
                    logins=await admin_repository.count_seen_since(session, since=current_from),
                    **current,
                ),
                previous=AdminPeriodCounts(
                    date_from=previous_from.date(),
                    date_to=(current_from - timedelta(days=1)).date(),
                    logins=previous_logins,
                    **previous,
                ),
                points=_points(
                    events,
                    start=current_from,
                    step=timedelta(hours=1) if days == 1 else timedelta(days=1),
                    now=now,
                    total_before=current["total"] - current["new"],
                    journal_start=journal_start,
                ),
            )
        )
    return result


async def get_stats(session: AsyncSession) -> AdminStats:
    now = _now()
    grace = settings.BILLING_PAST_DUE_GRACE_DAYS
    users = await admin_repository.user_totals(session, now)
    if _team_model_on():
        # Count each owner once, but each subscription contributes its own monthly value.
        running = await admin_repository.active_team_plans(session, now)
        paid = len({owner for owner, _, _ in running})
        tiers = dict(free=users["total"] - paid, paid=paid, trial=0, past_due=0)
        revenue = 0
        for _, created, billing in running:
            state = team_billing_service.state_of(billing, created, now)
            plan = TEAM_PLANS[billing.plan_code]
            revenue += plan.price_year_kopecks // 12 if state.term == INTERVAL_YEAR else plan.price_kopecks
    else:
        tiers = await admin_repository.tier_totals(session, now, grace)
        paying = await admin_repository.paid_by_interval(session, now)
        revenue = sum(_monthly_kopecks(plan, interval, count) for plan, interval, count in paying)
    cost_usd: Decimal = await billing_repository.sum_ai_cost_usd(
        session, since=now - timedelta(days=30)
    )
    cost_rub = float(cost_usd) * settings.AI_COST_RUB_PER_USD
    journal_start = await admin_repository.login_journal_start(session)
    return AdminStats(
        users=AdminUserStats(**users),
        plans=AdminTierStats(
            free=tiers[admin_repository.TIER_FREE],
            trial=tiers[admin_repository.TIER_TRIAL],
            paid=tiers[admin_repository.TIER_PAID],
            past_due=tiers[admin_repository.TIER_PAST_DUE],
        ),
        expected_monthly_revenue_kopecks=revenue,
        received_30d_kopecks=await payment_repository.sum_received(
            session, since=now - timedelta(days=30)
        ),
        ai_cost_usd_30d=float(cost_usd),
        ai_cost_rub_30d=round(cost_rub, 2),
        # A ratio: 0.12 is twelve percent of the revenue (the cost in kopecks over the revenue)
        ai_cost_share_of_revenue=round(cost_rub * 100 / revenue, 4) if revenue > 0 else None,
        pending_plan_requests=await plan_request_repository.count_pending(session),
        dynamics=await user_dynamics(session, now, journal_start),
        logins_since=journal_start.astimezone(MOSCOW).date() if journal_start else None,
    )
