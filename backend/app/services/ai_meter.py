"""Metering of one AI action: the limits before the LLM call, the real usage after it.

    async with ai_meter.action(user, ai_meter.ACTION_AI_CHAT, survey_id=survey.id):
        return await survey_ai_analysis_service.chat(...)

The meter uses short sessions of its own: the reservation has to be visible to parallel requests
before the slow LLM call starts, and it must not depend on the caller committing.

Always on: the AI switch of the account (``users.ai_enabled``), the optional spending cap of the
whole service, and the usage log. Only with BILLING_ENABLED: the plan's token allowance. Only with
BILLING_ENFORCE as well: it blocks (without it the tokens are just counted).

The allowance is checked before the call (is anything left?) and charged after it with the tokens
the LLM really used, so one action may end a little over the allowance but is never cut in half.
Running out of tokens stops only the AI: collecting and the plain analysis go on.
"""

from __future__ import annotations

import logging
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.constants.billing_plans import METRIC_AI_TOKENS, Plan
from app.core.config import settings
from app.core.database import async_session_factory
from app.core.metrics import AI_ACTIONS, AI_COST_USD, AI_TOKENS, BILLING_LIMIT_HIT
from app.models.user import User
from app.repositories import billing_repository, token_grant_repository
from app.services import ai_pool, ai_usage, billing_service, team_billing_service
from app.services import subscription_lifecycle_service as lifecycle

logger = logging.getLogger(__name__)

ACTION_SURVEY_BUILD = "survey_build"
ACTION_SURVEY_EDIT = "survey_edit"
ACTION_TEMPLATE_RECOMMEND = "template_recommend"
ACTION_AI_SUMMARY = "ai_summary"
ACTION_AI_CHAT = "ai_chat"

OUTCOME_OK = "ok"
OUTCOME_FAILED = "failed"

LIMIT_AI_TOKENS = "ai_tokens"
# A member's personal cap inside the team pool
LIMIT_AI_MEMBER = "ai_member_tokens"
LIMIT_AI_DAILY_BUDGET = "ai_daily_budget"

_DAILY_WINDOW = timedelta(hours=24)


@dataclass(frozen=True)
class _Reservation:
    """Where the tokens of the action are charged: the counter of the allowance window."""

    # Whose counter: the user's own, or the pool of the team owner (see ai_pool)
    payer: ai_pool.Payer
    window_start: datetime
    limit: int
    # The plan that sets the weight of a token of the base model
    plan: Plan
    # The team model: the team whose balances pay for the action, and the model it was cleared to use
    team_org_id: uuid.UUID | None = None
    model: str | None = None


def _flag(enforced: bool) -> str:
    return "true" if enforced else "false"


async def _check_daily_budget(session: AsyncSession) -> None:
    """The cap on what the whole service spends on AI in 24 hours, a guard against a runaway bill."""
    cap = Decimal(str(settings.AI_DAILY_BUDGET_USD))
    if cap <= 0:
        return
    since = datetime.now(timezone.utc) - _DAILY_WINDOW
    if await billing_repository.sum_ai_cost_usd(session, since=since) >= cap:
        BILLING_LIMIT_HIT.labels(LIMIT_AI_DAILY_BUDGET, "all", _flag(True)).inc()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "ai_budget_exceeded",
                "message": "ИИ временно недоступен. Попробуйте позже.",
            },
        )


async def check_service_budget() -> None:
    """Only the cap of the whole service, for AI called without an account (the landing demo)."""
    async with async_session_factory() as session:
        await _check_daily_budget(session)


def _refuse_model(model: str | None) -> None:
    """Outside the team model nobody picks a model: the shared setting is the only one."""
    if not team_billing_service.is_base_model(model):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "model_locked", "message": "Выбор модели для этой команды недоступен."},
        )


async def _reserve(
    user: User, organization_id: uuid.UUID | None, model: str | None = None
) -> _Reservation | None:
    """Check that the allowance of AI tokens is not used up, before the LLM is called.

    The allowance is the user's own, or the pool of the team owner when the action runs inside a
    paid team (then the member's personal cap is checked too). In the team model it is the team's
    own balances, and the model the person asked for is checked here, on the server. Returns None
    when there is nothing to charge later (billing is off).
    """
    async with async_session_factory() as session:
        await _check_daily_budget(session)
        payer = await ai_pool.resolve_payer(session, user, organization_id)
        if payer.team and organization_id is not None:
            access = await team_billing_service.check_ai_access(session, organization_id, model)
            ent = team_billing_service.entitlements_of(access.state)
            if payer.cap is not None:
                member_counters = await billing_repository.get_usage(
                    session, payer.cap.user_id, ent.ai_window_start
                )
                _check_limit(
                    ent,
                    LIMIT_AI_MEMBER,
                    member_counters.get(payer.cap.metric, 0),
                    payer.cap.limit,
                    team_member=True,
                )
            await session.commit()
            return _Reservation(
                payer=payer,
                window_start=ent.ai_window_start,
                limit=ent.plan.ai_tokens_per_period,
                plan=ent.plan,
                team_org_id=organization_id,
                model=access.model,
            )
        _refuse_model(model)
        ent = await billing_service.get_entitlements(session, payer.user_id)
        if not ent.billing_enabled:
            return None
        plan = ent.plan
        limit = plan.ai_tokens_per_period

        counters = await billing_repository.get_usage(session, payer.user_id, ent.ai_window_start)
        used = counters.get(METRIC_AI_TOKENS, 0)
        # Once the quota of the period is used up, the packs bought on top of it are spent
        if used < limit or await token_grant_repository.remaining(
            session, payer.user_id, datetime.now(timezone.utc)
        ) <= 0:
            _check_limit(
                ent,
                LIMIT_AI_TOKENS,
                used,
                limit,
                team_member=payer.pooled and payer.user_id != user.id,
            )

        if payer.cap is not None:
            member_counters = await billing_repository.get_usage(
                session, payer.cap.user_id, ent.ai_window_start
            )
            _check_limit(
                ent,
                LIMIT_AI_MEMBER,
                member_counters.get(payer.cap.metric, 0),
                payer.cap.limit,
                team_member=True,
            )
        # The row of the subscription may have just been created
        await session.commit()
        return _Reservation(
            payer=payer, window_start=ent.ai_window_start, limit=limit, plan=plan
        )


def _check_limit(
    ent: billing_service.Entitlements,
    limit_name: str,
    used: int,
    limit: int,
    *,
    team_member: bool = False,
) -> None:
    """Count a used-up allowance, and refuse the action when the limits are enforced.

    ``team_member`` is True when the pool that ran out belongs to the owner of the team and the person
    who acts is somebody else: the window then asks them to turn to the owner, not to pay.
    """
    if used < limit:
        return
    enforced = settings.BILLING_ENFORCE
    BILLING_LIMIT_HIT.labels(limit_name, ent.plan.code, _flag(enforced)).inc()
    if enforced:
        error = billing_service.limit_reached_error(ent, limit_name, used, limit)
        error.detail["team_member"] = team_member
        # The free allowance is never renewed: there is no date to wait for
        error.detail["resets_at"] = ent.ai_window_end.isoformat() if ent.ai_window_end else None
        raise error


async def _settle(
    user_id: uuid.UUID,
    name: str,
    survey_id: uuid.UUID | None,
    organization_id: uuid.UUID | None,
    reservation: _Reservation | None,
    collector: ai_usage.UsageCollector,
    outcome: str,
) -> None:
    """Charge the tokens the LLM really used, and write them down in the usage log.

    The counters get the weighted amount (Токены+, see ai_pool.charged_tokens); the log keeps both
    the real tokens and the amount charged.
    """
    AI_ACTIONS.labels(name, outcome).inc()
    tokens = collector.prompt_tokens + collector.completion_tokens
    if collector.calls:
        AI_TOKENS.labels("prompt", name).inc(collector.prompt_tokens)
        AI_TOKENS.labels("completion", name).inc(collector.completion_tokens)
        AI_COST_USD.labels(name).inc(float(collector.cost_usd))

    # A failed action, or one that never reached the LLM (nothing was generated), is not charged
    charge = reservation is not None and outcome == OUTCOME_OK and collector.calls > 0 and tokens > 0
    if not charge and not collector.calls:
        return
    charged = (
        ai_pool.charged_tokens(tokens, collector.model, reservation.plan)
        if charge and reservation is not None
        else None
    )
    charge_unit = "credit_tokens" if charged is not None else None
    # (in the team model the amount is set again below, from the balance the team really spends)
    try:
        async with async_session_factory() as session:
            if charge and reservation is not None and reservation.team_org_id is not None:
                # The team model: both balances of the team, one lock, never below zero
                taken = await team_billing_service.charge(
                    session, reservation.team_org_id, tokens, collector.model
                )
                charged = taken.amount
                charge_unit = "tokens" if taken.mode == team_billing_service.AI_FREE else "tokens_plus"
                payer = reservation.payer
                if payer.cap is not None:
                    await billing_repository.add_usage(
                        session, payer.cap.user_id, payer.cap.metric, reservation.window_start, charged
                    )
            elif charge and reservation is not None and charged is not None:
                payer = reservation.payer
                total = await billing_repository.add_usage(
                    session, payer.user_id, METRIC_AI_TOKENS, reservation.window_start, charged
                )
                # The part of this action above the quota of the period comes out of the packs
                over_quota = total - max(reservation.limit, total - charged)
                if over_quota > 0:
                    await token_grant_repository.consume(
                        session, payer.user_id, over_quota, datetime.now(timezone.utc)
                    )
                if payer.cap is not None:
                    await billing_repository.add_usage(
                        session, payer.cap.user_id, payer.cap.metric, reservation.window_start, charged
                    )
                # The warning goes to the payer: the owner of the pool
                await lifecycle.warn_if_near_limit(
                    session,
                    payer.user_id,
                    METRIC_AI_TOKENS,
                    total,
                    reservation.limit,
                    reservation.window_start,
                    previous=total - charged,
                )
            if collector.calls:
                # A failed action still cost tokens, so it stays in the log
                await billing_repository.add_ai_usage_log(
                    session,
                    user_id=user_id,
                    survey_id=survey_id,
                    organization_id=organization_id,
                    charged_tokens=charged,
                    charge_unit=charge_unit,
                    action=name,
                    calls=collector.calls,
                    model=collector.model,
                    prompt_tokens=collector.prompt_tokens,
                    completion_tokens=collector.completion_tokens,
                    cost_usd=collector.cost_usd,
                    status=outcome,
                )
            await session.commit()
            collector.charged = charged
            collector.unit = charge_unit
    except Exception:
        # The answer is already generated: bookkeeping must never take it away from the user
        logger.exception("Could not settle the AI usage of %s for user %s", name, user_id)


@asynccontextmanager
async def action(
    user: User,
    name: str,
    *,
    survey_id: uuid.UUID | None = None,
    organization_id: uuid.UUID | None = None,
    model: str | None = None,
) -> AsyncIterator[ai_usage.UsageCollector]:
    """Wrap everything that calls the LLM for one user-facing AI action.

    ``organization_id`` is the team the action works for (the team of the survey): inside a paid
    team the tokens come from its pool, and a reader is refused. ``model`` is the model the person
    picked; it is checked against the team's balances, and the base model is used when it is None.
    """
    if not user.ai_enabled:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "ai_disabled",
                "message": "ИИ отключён для вашего аккаунта. Напишите в поддержку.",
            },
        )
    if name == ACTION_TEMPLATE_RECOMMEND:
        # Service-funded selection still respects the daily budget and logs provider cost.
        await check_service_budget()
        reservation = None
    else:
        reservation = await _reserve(user, organization_id, model)
    collector = ai_usage.UsageCollector(
        model_override=reservation.model if reservation is not None else None
    )
    token = ai_usage.activate(collector)
    outcome = OUTCOME_OK
    try:
        yield collector
    except BaseException:
        outcome = OUTCOME_FAILED
        raise
    finally:
        ai_usage.deactivate(token)
        await _settle(user.id, name, survey_id, organization_id, reservation, collector, outcome)
