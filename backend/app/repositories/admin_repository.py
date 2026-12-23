"""Reads for the administrator's pages: the user table, the counters and the AI spending.

Nothing here changes data. "Which plan does a person have" depends on the clock, so the tiers are
SQL conditions built from ``now`` and mirror ``billing_service.effective_plan_code``.
"""

import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import NamedTuple

from sqlalchemy import ColumnElement, and_, case, exists, false, func, or_, select, tuple_
from sqlalchemy.ext.asyncio import AsyncSession

from app.constants.billing_plans import (
    PLAN_START,
    STATUS_ACTIVE,
    STATUS_PAST_DUE,
    STATUS_TRIALING,
    TEAM_PLANS,
)
from app.models.ai_usage_log import AIUsageLog
from app.models.organization import Organization, OrganizationMember
from app.models.subscription import Subscription
from app.core.request_service import SERVICE_SURVEYS
from app.models.survey import Survey, SurveyProject, SurveyResponse
from app.models.team_billing import TeamBilling
from app.models.usage_counter import UsageCounter
from app.models.user import User
from app.models.user_login import UserLogin
from app.models.user_onboarding import UserOnboarding
from app.repositories.survey_repository import WELCOME_PROJECT_NAME, WELCOME_SURVEY_NAME

TIER_FREE = "free"
TIER_PAID = "paid"
TIER_TRIAL = "trial"
TIER_PAST_DUE = "past_due"
TIERS = (TIER_FREE, TIER_PAID, TIER_TRIAL, TIER_PAST_DUE)

SORT_COLUMNS = ("created_at", "last_login_at", "email", "name", "plan_ends_at")


def _not_the_sample() -> ColumnElement[bool]:
    """Leaves out the sample survey every personal workspace starts with: it is not the person's own."""
    # Users can also create their own surveys in the welcome project.
    return or_(
        SurveyProject.id.is_(None),
        SurveyProject.name != WELCOME_PROJECT_NAME,
        Survey.name != WELCOME_SURVEY_NAME,
    )


def _like_pattern(text_value: str) -> str:
    escaped = text_value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


def tier_conditions(
    now: datetime, grace_days: int
) -> tuple[ColumnElement[bool], ColumnElement[bool], ColumnElement[bool]]:
    """(paid and running, trial running, paid but late within the grace period)."""
    paid_plan = Subscription.plan_code != PLAN_START
    active = and_(
        paid_plan, Subscription.status == STATUS_ACTIVE, Subscription.current_period_end > now
    )
    trial = and_(
        paid_plan, Subscription.status == STATUS_TRIALING, Subscription.trial_ends_at > now
    )
    past_due = and_(
        paid_plan,
        Subscription.status == STATUS_PAST_DUE,
        Subscription.current_period_end + timedelta(days=grace_days) > now,
    )
    return active, trial, past_due


def _made_a_survey() -> ColumnElement[bool]:
    """The person is the author of a survey of their own (any status, the sample survey aside)."""
    return exists(
        select(Survey.id)
        .outerjoin(SurveyProject, SurveyProject.id == Survey.project_id)
        .where(Survey.created_by_user_id == User.id, _not_the_sample())
    )


def _ran_the_ai() -> ColumnElement[bool]:
    """Any AI action of the person is in the log; a failed one counts too, it was a real attempt."""
    return exists(select(AIUsageLog.id).where(AIUsageLog.user_id == User.id))


def _tier_condition(tier: str, now: datetime, grace_days: int) -> ColumnElement[bool]:
    active, trial, past_due = tier_conditions(now, grace_days)
    if tier == TIER_PAID:
        return active
    if tier == TIER_TRIAL:
        return trial
    if tier == TIER_PAST_DUE:
        return past_due
    # A person without a subscription row is on the free plan; NULL comparisons must not hide them
    return ~func.coalesce(or_(active, trial, past_due), false())


def _active_team_plans(now: datetime):
    return (
        select(Organization.owner_user_id, Organization.created_at, TeamBilling)
        .join(TeamBilling, TeamBilling.organization_id == Organization.id)
        .where(
            Organization.service == SERVICE_SURVEYS,
            TeamBilling.plan_code.in_(TEAM_PLANS.keys()),
            TeamBilling.period_end > now,
        )
    )


async def active_team_plans(session: AsyncSession, now: datetime):
    return (await session.execute(_active_team_plans(now))).all()


def _order_by(sort: str, descending: bool, now: datetime, grace_days: int, team_end=None) -> list[ColumnElement]:
    if sort == "name":
        columns = [func.lower(User.last_name), func.lower(User.first_name)]
    elif sort == "email":
        columns = [func.lower(User.email)]
    elif sort == "last_login_at":
        columns = [User.last_login_at]
    elif sort == "plan_ends_at" and team_end is not None:
        columns = [team_end]
    elif sort == "plan_ends_at":
        # The table shows the end of the plan that applies now; a free person has none, whatever
        # date the stored period carries
        active, trial, past_due = tier_conditions(now, grace_days)
        columns = [case((or_(active, trial, past_due), Subscription.current_period_end), else_=None)]
    else:
        columns = [User.created_at]
    ordered = [(c.desc() if descending else c.asc()).nulls_last() for c in columns]
    # A stable order, so a row never appears on two pages
    return [*ordered, User.id.asc()]


async def list_users(
    session: AsyncSession,
    *,
    now: datetime,
    grace_days: int,
    query: str | None,
    tier: str | None,
    email_verified: bool | None,
    is_active: bool | None,
    role: str | None,
    deletion_requested: bool | None,
    sort: str,
    descending: bool,
    offset: int,
    limit: int | None,
    created_survey: bool | None = None,
    used_ai: bool | None = None,
    team_model: bool = False,
) -> tuple[list[tuple[User, Subscription | None]], int]:
    """One page of people with their subscription rows and how many match the filters in all."""
    conditions: list[ColumnElement[bool]] = []
    if query:
        pattern = _like_pattern(query.strip())
        conditions.append(
            or_(
                User.email.ilike(pattern, escape="\\"),
                User.full_name.ilike(pattern, escape="\\"),
                User.first_name.ilike(pattern, escape="\\"),
                User.last_name.ilike(pattern, escape="\\"),
            )
        )
    team_end = None
    if team_model and (tier or sort == "plan_ends_at"):
        team_end = (
            _active_team_plans(now).with_only_columns(func.max(TeamBilling.period_end))
            .select_from(Organization).where(Organization.owner_user_id == User.id)
            .scalar_subquery()
        )
    if tier is not None and team_end is not None:
        conditions.append({TIER_PAID: team_end.is_not(None), TIER_FREE: team_end.is_(None)}.get(tier, false()))
    elif tier is not None:
        conditions.append(_tier_condition(tier, now, grace_days))
    if email_verified is not None:
        conditions.append(
            User.email_verified_at.is_not(None) if email_verified else User.email_verified_at.is_(None)
        )
    if is_active is not None:
        conditions.append(User.is_active.is_(is_active))
    if role is not None:
        conditions.append(User.role == role)
    if deletion_requested is not None:
        conditions.append(
            User.deletion_requested_at.is_not(None)
            if deletion_requested
            else User.deletion_requested_at.is_(None)
        )

    if created_survey is not None:
        conditions.append(_made_a_survey() if created_survey else ~_made_a_survey())
    if used_ai is not None:
        conditions.append(_ran_the_ai() if used_ai else ~_ran_the_ai())

    join = User.id == Subscription.user_id
    stmt = select(User, Subscription).outerjoin(Subscription, join)
    count_stmt = select(func.count(User.id)).select_from(User).outerjoin(Subscription, join)
    for condition in conditions:
        stmt = stmt.where(condition)
        count_stmt = count_stmt.where(condition)

    stmt = stmt.order_by(*_order_by(sort, descending, now, grace_days, team_end)).offset(offset)
    if limit is not None:
        stmt = stmt.limit(limit)
    rows = (await session.execute(stmt)).all()
    total = int((await session.execute(count_stmt)).scalar_one() or 0)
    return [(user, sub) for user, sub in rows], total


async def get_user(session: AsyncSession, user_id: uuid.UUID) -> User | None:
    return (await session.execute(select(User).where(User.id == user_id))).scalar_one_or_none()


async def count_other_active_admins(
    session: AsyncSession, admin_role: str, excluding: uuid.UUID
) -> int:
    result = await session.execute(
        select(func.count(User.id)).where(
            User.role == admin_role, User.is_active.is_(True), User.id != excluding
        )
    )
    return int(result.scalar_one() or 0)


async def emails_by_id(session: AsyncSession, user_ids: set[uuid.UUID]) -> dict[uuid.UUID, str]:
    if not user_ids:
        return {}
    result = await session.execute(select(User.id, User.email).where(User.id.in_(user_ids)))
    return {user_id: email for user_id, email in result.all()}


# ─── Per-row numbers for one page of the table ────────────────────────────────


async def usage_by_user(
    session: AsyncSession, periods: dict[uuid.UUID, datetime], metric: str
) -> dict[uuid.UUID, int]:
    """The metered value of the metric in each user's own billing period."""
    if not periods:
        return {}
    pairs = [(user_id, start) for user_id, start in periods.items()]
    result = await session.execute(
        select(UsageCounter.user_id, UsageCounter.value).where(
            UsageCounter.metric == metric,
            tuple_(UsageCounter.user_id, UsageCounter.period_start).in_(pairs),
        )
    )
    return {user_id: value for user_id, value in result.all()}


@dataclass(frozen=True)
class TeamOfUser:
    """One team of the surveys service a person belongs to, with the balances it keeps."""

    id: uuid.UUID
    name: str
    created_at: datetime
    owner_user_id: uuid.UUID
    role_tag: str
    member_cap: int | None
    members_count: int
    billing: TeamBilling | None


async def lock_owned_team(session: AsyncSession, user_id: uuid.UUID, org_id: uuid.UUID) -> Organization | None:
    """Only the current owner's card may grant a plan to a surveys workspace."""
    return await session.scalar(
        select(Organization)
        .join(OrganizationMember, OrganizationMember.organization_id == Organization.id)
        .where(
            Organization.id == org_id,
            Organization.service == SERVICE_SURVEYS,
            Organization.owner_user_id == user_id,
            OrganizationMember.user_id == user_id,
        )
        .with_for_update(of=Organization)
    )


async def teams_of_users(
    session: AsyncSession, user_ids: list[uuid.UUID]
) -> dict[uuid.UUID, list[TeamOfUser]]:
    """The teams of the surveys service each person is in, the ones they own first, then by age.

    The balances (``billing``) are None for a team that never ran the AI.
    """
    if not user_ids:
        return {}
    members = (
        select(OrganizationMember.organization_id, func.count(OrganizationMember.id).label("n"))
        .group_by(OrganizationMember.organization_id)
        .subquery()
    )
    result = await session.execute(
        select(Organization, OrganizationMember, members.c.n, TeamBilling)
        .join(OrganizationMember, OrganizationMember.organization_id == Organization.id)
        .outerjoin(members, members.c.organization_id == Organization.id)
        .outerjoin(TeamBilling, TeamBilling.organization_id == Organization.id)
        .where(OrganizationMember.user_id.in_(user_ids), Organization.service == SERVICE_SURVEYS)
    )
    teams: dict[uuid.UUID, list[TeamOfUser]] = {}
    for org, member, count, billing in result.all():
        teams.setdefault(member.user_id, []).append(
            TeamOfUser(
                id=org.id,
                name=org.name,
                created_at=org.created_at,
                owner_user_id=org.owner_user_id,
                role_tag=member.role_tag,
                member_cap=member.token_plus_limit,
                members_count=count or 0,
                billing=billing,
            )
        )
    for user_id, items in teams.items():
        items.sort(key=lambda team: (team.owner_user_id != user_id, team.created_at))
    return teams


async def charged_tokens_by_team(
    session: AsyncSession,
    org_ids: list[uuid.UUID],
    *,
    since: datetime,
    user_id: uuid.UUID | None = None,
) -> dict[uuid.UUID, int]:
    """Токены+ the AI took from each team since a moment: all members, or one person's share."""
    if not org_ids:
        return {}
    stmt = (
        select(AIUsageLog.organization_id, func.coalesce(func.sum(AIUsageLog.charged_tokens), 0))
        .where(AIUsageLog.organization_id.in_(org_ids), AIUsageLog.created_at >= since)
        .group_by(AIUsageLog.organization_id)
    )
    if user_id is not None:
        stmt = stmt.where(AIUsageLog.user_id == user_id)
    result = await session.execute(stmt)
    return {org_id: int(total) for org_id, total in result.all()}


@dataclass(frozen=True)
class SurveyOfAuthor:
    """A survey with what came in: all the responses, the ones kept back by a quota, the made-up ones."""

    survey: Survey
    responses: int
    locked: int
    demo: int
    # Responses that carry the key of a browser, and how many different browsers they came from
    identified: int
    respondents: int
    last_response_at: datetime | None


async def diagnostic_surveys(
    session: AsyncSession, user_id: uuid.UUID, *, query: str = "", survey_id: uuid.UUID | None = None,
) -> list[dict]:
    """Include shared, archived and welcome surveys. Recheck membership on every run."""
    stmt = (
        select(
            Survey.id, Survey.name, Survey.status, Survey.organization_id,
            Organization.name.label("team_name"), SurveyProject.name.label("project_name"),
            OrganizationMember.role_tag.label("role"),
        )
        .join(Organization, Organization.id == Survey.organization_id)
        .join(OrganizationMember, OrganizationMember.organization_id == Organization.id)
        .join(SurveyProject, SurveyProject.id == Survey.project_id).where(Survey.kind == "survey")
        .where(OrganizationMember.user_id == user_id, Organization.service == SERVICE_SURVEYS)
    )
    if survey_id is not None:
        stmt = stmt.where(Survey.id == survey_id)
    if query.strip():
        pattern = _like_pattern(query.strip())
        stmt = stmt.where(or_(
            Survey.name.ilike(pattern), Organization.name.ilike(pattern), SurveyProject.name.ilike(pattern),
        ))
    result = await session.execute(stmt.order_by(Survey.updated_at.desc(), Survey.id).limit(100))
    return [dict(row) for row in result.mappings()]


async def surveys_of_author(
    session: AsyncSession, user_id: uuid.UUID, *, limit: int
) -> list[SurveyOfAuthor]:
    """The surveys a person made, the newest first; the sample survey every workspace starts with is left out."""
    response_id = SurveyResponse.id
    counts = (
        select(
            SurveyResponse.survey_id.label("survey_id"),
            func.count(response_id).label("total"),
            func.count(response_id).filter(SurveyResponse.locked.is_(True)).label("locked"),
            func.count(response_id)
            .filter(SurveyResponse.respondent_meta["demo"].astext == "true")
            .label("demo"),
            func.count(response_id).filter(SurveyResponse.respondent_key.is_not(None)).label("identified"),
            func.count(func.distinct(SurveyResponse.respondent_key)).label("respondents"),
            func.max(SurveyResponse.submitted_at).label("last"),
        )
        .group_by(SurveyResponse.survey_id)
        .subquery()
    )
    result = await session.execute(
        select(
            Survey,
            counts.c.total,
            counts.c.locked,
            counts.c.demo,
            counts.c.identified,
            counts.c.respondents,
            counts.c.last,
        )
        .outerjoin(counts, counts.c.survey_id == Survey.id)
        .outerjoin(SurveyProject, SurveyProject.id == Survey.project_id)
        .where(Survey.created_by_user_id == user_id, _not_the_sample())
        .order_by(Survey.created_at.desc())
        .limit(limit)
    )
    return [
        SurveyOfAuthor(
            survey,
            int(total or 0),
            int(locked or 0),
            int(demo or 0),
            int(identified or 0),
            int(respondents or 0),
            last,
        )
        for survey, total, locked, demo, identified, respondents, last in result.all()
    ]


async def respondent_summary(session: AsyncSession, survey_id: uuid.UUID) -> tuple[int, int]:
    """(responses that carry a key, different browsers among them) for one survey."""
    result = await session.execute(
        select(
            func.count(SurveyResponse.id).filter(SurveyResponse.respondent_key.is_not(None)),
            func.count(func.distinct(SurveyResponse.respondent_key)),
        ).where(SurveyResponse.survey_id == survey_id)
    )
    identified, respondents = result.one()
    return int(identified or 0), int(respondents or 0)


async def respondent_activity(
    session: AsyncSession, survey_id: uuid.UUID, keys: list[str]
) -> dict[str, tuple[int, int]]:
    """For each key: (its responses in this survey, other surveys it has answered)."""
    if not keys:
        return {}
    here = await session.execute(
        select(SurveyResponse.respondent_key, func.count(SurveyResponse.id))
        .where(SurveyResponse.survey_id == survey_id, SurveyResponse.respondent_key.in_(keys))
        .group_by(SurveyResponse.respondent_key)
    )
    elsewhere = await session.execute(
        select(SurveyResponse.respondent_key, func.count(func.distinct(SurveyResponse.survey_id)))
        .where(SurveyResponse.survey_id != survey_id, SurveyResponse.respondent_key.in_(keys))
        .group_by(SurveyResponse.respondent_key)
    )
    in_survey = {key: int(count) for key, count in here.all()}
    others = {key: int(count) for key, count in elsewhere.all()}
    return {key: (in_survey.get(key, 0), others.get(key, 0)) for key in keys}


async def survey_counts_by_owner(
    session: AsyncSession, owner_ids: list[uuid.UUID]
) -> dict[uuid.UUID, int]:
    if not owner_ids:
        return {}
    result = await session.execute(
        select(Organization.owner_user_id, func.count(Survey.id))
        .join(Survey, Survey.organization_id == Organization.id)
        .outerjoin(SurveyProject, SurveyProject.id == Survey.project_id)
        .where(
            Organization.owner_user_id.in_(owner_ids),
            _not_the_sample(),
        )
        .group_by(Organization.owner_user_id)
    )
    return {owner_id: count for owner_id, count in result.all()}


async def response_counts_by_owner(
    session: AsyncSession, owner_ids: list[uuid.UUID]
) -> dict[uuid.UUID, int]:
    """Responses the owner can see (those kept back by the quota are not counted)."""
    if not owner_ids:
        return {}
    result = await session.execute(
        select(Organization.owner_user_id, func.count(SurveyResponse.id))
        .join(Survey, Survey.organization_id == Organization.id)
        .join(SurveyResponse, SurveyResponse.survey_id == Survey.id)
        .outerjoin(SurveyProject, SurveyProject.id == Survey.project_id)
        .where(
            Organization.owner_user_id.in_(owner_ids),
            SurveyResponse.locked.is_(False),
            _not_the_sample(),
        )
        .group_by(Organization.owner_user_id)
    )
    return {owner_id: count for owner_id, count in result.all()}


async def survey_authors(session: AsyncSession, user_ids: list[uuid.UUID]) -> set[uuid.UUID]:
    """Those of the people who made at least one survey of their own."""
    if not user_ids:
        return set()
    result = await session.execute(
        select(Survey.created_by_user_id)
        .outerjoin(SurveyProject, SurveyProject.id == Survey.project_id)
        .where(Survey.created_by_user_id.in_(user_ids), _not_the_sample())
        .distinct()
    )
    return set(result.scalars().all())


async def ai_users(session: AsyncSession, user_ids: list[uuid.UUID]) -> set[uuid.UUID]:
    """Those of the people who ran the AI at least once."""
    if not user_ids:
        return set()
    result = await session.execute(
        select(AIUsageLog.user_id).where(AIUsageLog.user_id.in_(user_ids)).distinct()
    )
    return set(result.scalars().all())


async def onboarding_by_user(
    session: AsyncSession, user_ids: list[uuid.UUID]
) -> dict[uuid.UUID, UserOnboarding]:
    """The questionnaire rows of the people who answered it."""
    if not user_ids:
        return {}
    result = await session.execute(
        select(UserOnboarding).where(
            UserOnboarding.user_id.in_(user_ids), UserOnboarding.survey_completed_at.is_not(None)
        )
    )
    return {row.user_id: row for row in result.scalars().all()}


# ─── The summary page ─────────────────────────────────────────────────────────


async def user_totals(session: AsyncSession, now: datetime) -> dict[str, int]:
    week, month = now - timedelta(days=7), now - timedelta(days=30)
    row = (
        await session.execute(
            select(
                func.count(User.id),
                func.count(User.id).filter(User.created_at >= week),
                func.count(User.id).filter(User.created_at >= month),
                func.count(User.id).filter(User.last_login_at >= month),
                func.count(User.id).filter(User.email_verified_at.is_not(None)),
                func.count(User.id).filter(User.is_active.is_(False)),
            )
        )
    ).one()
    keys = ("total", "new_7d", "new_30d", "active_30d", "email_verified", "blocked")
    return {key: int(value or 0) for key, value in zip(keys, row)}


async def period_counts(session: AsyncSession, *, start: datetime, end: datetime) -> dict[str, int]:
    """How many people there were by ``end``, and how many registered or confirmed their email
    between ``start`` and ``end``."""
    row = (
        await session.execute(
            select(
                func.count(User.id).filter(User.created_at < end),
                func.count(User.id).filter(User.created_at >= start, User.created_at < end),
                func.count(User.id).filter(User.email_verified_at >= start, User.email_verified_at < end),
            )
        )
    ).one()
    return {key: int(value or 0) for key, value in zip(("total", "new", "verified"), row)}


class UserEvents(NamedTuple):
    """The moments the charts are drawn from."""

    created: list[datetime]
    verified: list[datetime]
    # Who signed in and when
    logins: list[tuple[uuid.UUID, datetime]]


async def user_events(session: AsyncSession, *, since: datetime) -> UserEvents:
    created = await session.execute(select(User.created_at).where(User.created_at >= since))
    verified = await session.execute(
        select(User.email_verified_at).where(User.email_verified_at >= since)
    )
    logins = await session.execute(
        select(UserLogin.user_id, UserLogin.logged_at).where(UserLogin.logged_at >= since)
    )
    return UserEvents(
        created=list(created.scalars().all()),
        verified=list(verified.scalars().all()),
        logins=[(row.user_id, row.logged_at) for row in logins],
    )


async def login_journal_start(session: AsyncSession) -> datetime | None:
    """The first sign-in the journal knows, None while it is empty."""
    return await session.scalar(select(func.min(UserLogin.logged_at)))


async def count_seen_since(session: AsyncSession, *, since: datetime) -> int:
    """People who signed in since then. Exact without the journal: the account keeps the latest."""
    return int(await session.scalar(select(func.count(User.id)).where(User.last_login_at >= since)) or 0)


async def count_logged_in(session: AsyncSession, *, start: datetime, end: datetime) -> int:
    """People who signed in between the two moments, by the journal."""
    statement = select(func.count(func.distinct(UserLogin.user_id))).where(
        UserLogin.logged_at >= start, UserLogin.logged_at < end
    )
    return int(await session.scalar(statement) or 0)


async def tier_totals(session: AsyncSession, now: datetime, grace_days: int) -> dict[str, int]:
    active, trial, past_due = tier_conditions(now, grace_days)
    row = (
        await session.execute(
            select(
                func.count(User.id),
                func.count(User.id).filter(active),
                func.count(User.id).filter(trial),
                func.count(User.id).filter(past_due),
            )
            .select_from(User)
            .outerjoin(Subscription, User.id == Subscription.user_id)
        )
    ).one()
    total, paid, on_trial, late = (int(value or 0) for value in row)
    return {
        TIER_PAID: paid,
        TIER_TRIAL: on_trial,
        TIER_PAST_DUE: late,
        TIER_FREE: total - paid - on_trial - late,
    }


async def paid_by_interval(
    session: AsyncSession, now: datetime
) -> list[tuple[str, str, int]]:
    """(plan, billing interval, how many) for the paid plans that run now, trials excluded."""
    active, _, _ = tier_conditions(now, 0)
    result = await session.execute(
        select(Subscription.plan_code, Subscription.billing_interval, func.count(Subscription.id))
        .where(active)
        .group_by(Subscription.plan_code, Subscription.billing_interval)
    )
    return [(plan, interval, int(count)) for plan, interval, count in result.all()]


async def list_ai_usage(
    session: AsyncSession, user_id: uuid.UUID, *, limit: int
) -> list[AIUsageLog]:
    result = await session.execute(
        select(AIUsageLog)
        .where(AIUsageLog.user_id == user_id)
        .order_by(AIUsageLog.created_at.desc())
        .limit(limit)
    )
    return list(result.scalars().all())
