"""Plan catalogue. Prices and limits live in code; the database stores only the plan code."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass, replace
from datetime import datetime, timezone
from types import MappingProxyType
from typing import Any

PLAN_START = "start"
# One-off access: a fixed allowance of AI tokens for a fixed time, no auto-renewal
PLAN_PACK = "pack"
PLAN_RESEARCHER = "researcher"
# Stand-in plan while billing is switched off: no limits, every feature
PLAN_UNLIMITED = "unlimited"

STATUS_ACTIVE = "active"
STATUS_TRIALING = "trialing"
STATUS_PAST_DUE = "past_due"
STATUS_EXPIRED = "expired"

INTERVAL_NONE = "none"
INTERVAL_MONTH = "month"
INTERVAL_YEAR = "year"
INTERVAL_ONE_OFF = "one_off"

FEATURE_CROSSTABS = "crosstabs"
FEATURE_CSV_EXPORT = "csv_export"
FEATURE_QUALITY_FILTER = "quality_filter"
FEATURE_ALL_METHODOLOGIES = "all_methodologies"

METRIC_AI_TOKENS = "ai_tokens"
METRIC_RESPONSES = "responses"

# A billing period is 30 days from the start of the subscription, not a calendar month
PERIOD_DAYS = 30

# One-off pack ("Тест"): a fixed allowance of AI tokens, no auto-renewal
PACK_PRICE_KOPECKS = 25_000
PACK_DAYS = 60

# Where the AI allowance of a plan is counted over
AI_WINDOW_LIFETIME = "lifetime"  # once, for good (the free plan)
AI_WINDOW_PERIOD = "period"  # the whole paid period (the one-off pack)
AI_WINDOW_MONTH = "month"  # renewed every 30 days inside the paid period (the subscription)

# The free allowance is not renewed, so its counter lives under one fixed moment
AI_LIFETIME_ANCHOR = datetime(2000, 1, 1, tzinfo=timezone.utc)

# Collecting data is never limited: surveys, responses and the plain analysis are open on every
# plan, only the AI is metered (see docs/MONETIZATION_MODEL.md)
_NO_LIMIT = 1_000_000_000


@dataclass(frozen=True)
class Plan:
    code: str
    title: str
    max_active_surveys: int
    max_projects: int
    max_questions: int
    responses_per_period: int
    max_analyzed_responses: int
    # AI allowance in tokens (prompt + completion) over `ai_window`
    ai_tokens_per_period: int
    ai_window: str
    features: frozenset[str]
    price_month_kopecks: int
    price_year_kopecks: int
    # How many Токенов+ one token of the base model costs (a token of any other model costs 1).
    # 1.0 everywhere for now: the weight 0.2 of docs/TARIFFS_FINAL.md §5 goes in together with the
    # new quotas at the payment stage, otherwise the allowance of the current plans would change
    base_model_weight: float = 1.0


# The numeric limits an administrator may override for one user
LIMIT_FIELDS = (
    "max_active_surveys",
    "max_projects",
    "max_questions",
    "responses_per_period",
    "max_analyzed_responses",
    "ai_tokens_per_period",
)

_PAID_FEATURES = frozenset(
    {FEATURE_CROSSTABS, FEATURE_CSV_EXPORT, FEATURE_QUALITY_FILTER, FEATURE_ALL_METHODOLOGIES}
)
# The one-off pack opens the full export, not the cross-tabs and the bot filter of the subscription
_PACK_FEATURES = frozenset({FEATURE_CSV_EXPORT, FEATURE_ALL_METHODOLOGIES})

# Methodologies of the catalogue open on the free plan (the "student set"); the paid plan has all 16
BASIC_METHODOLOGIES = frozenset(
    {"likert", "nps", "csat", "cognitive_interviewing", "attention_check"}
)

START = Plan(
    code=PLAN_START,
    title="Старт",
    max_active_surveys=_NO_LIMIT,
    max_projects=_NO_LIMIT,
    max_questions=_NO_LIMIT,
    responses_per_period=_NO_LIMIT,
    max_analyzed_responses=_NO_LIMIT,
    ai_tokens_per_period=150_000,
    ai_window=AI_WINDOW_LIFETIME,
    features=frozenset(),
    price_month_kopecks=0,
    price_year_kopecks=0,
)

# Sold once for PACK_PRICE_KOPECKS, so it has no monthly or yearly price
PACK = Plan(
    code=PLAN_PACK,
    title="Тест",
    max_active_surveys=_NO_LIMIT,
    max_projects=_NO_LIMIT,
    max_questions=_NO_LIMIT,
    responses_per_period=_NO_LIMIT,
    max_analyzed_responses=_NO_LIMIT,
    ai_tokens_per_period=2_000_000,
    ai_window=AI_WINDOW_PERIOD,
    features=_PACK_FEATURES,
    price_month_kopecks=0,
    price_year_kopecks=0,
)

RESEARCHER = Plan(
    code=PLAN_RESEARCHER,
    title="Исследователь",
    max_active_surveys=_NO_LIMIT,
    max_projects=_NO_LIMIT,
    max_questions=_NO_LIMIT,
    responses_per_period=_NO_LIMIT,
    max_analyzed_responses=_NO_LIMIT,
    ai_tokens_per_period=6_000_000,
    ai_window=AI_WINDOW_MONTH,
    features=_PAID_FEATURES,
    price_month_kopecks=69_000,
    # 25 % off twelve months of 690 ₽: 6 210 ₽
    price_year_kopecks=621_000,
)

UNLIMITED = Plan(
    code=PLAN_UNLIMITED,
    title="Без ограничений",
    max_active_surveys=_NO_LIMIT,
    max_projects=_NO_LIMIT,
    max_questions=_NO_LIMIT,
    responses_per_period=_NO_LIMIT,
    max_analyzed_responses=_NO_LIMIT,
    ai_tokens_per_period=_NO_LIMIT,
    ai_window=AI_WINDOW_PERIOD,
    features=_PAID_FEATURES,
    price_month_kopecks=0,
    price_year_kopecks=0,
)

# Plans a user can have in the database, in the order they are shown
PLANS: Mapping[str, Plan] = MappingProxyType(
    {PLAN_START: START, PLAN_PACK: PACK, PLAN_RESEARCHER: RESEARCHER}
)


# The seat model of docs/TARIFFS_FINAL.md §3 and §5, in force while SEAT_PRICING_ENABLED is on:
# 2 million Токенов+ a month for every seat, 1 million in the pack, and a token of the base model
# counts as 0.2 of a Токен+. The trial gives one seat's quota for its 14 days of the 30.

# The extra pack on top of a running subscription or pack: 1 million Токенов+ for 300 ₽, 90 days
ADDON_PRICE_KOPECKS = 30_000
ADDON_TOKENS = 1_000_000
ADDON_DAYS = 90

SEAT_AI_TOKENS = 2_000_000
SEAT_MODEL_PACK_AI_TOKENS = 1_000_000
SEAT_MODEL_BASE_WEIGHT = 0.2
TRIAL_QUOTA_DAYS = 14


def seat_model_plan(plan: Plan, seats: int = 1, *, trialing: bool = False) -> Plan:
    """The plan with the quota of the seat model; the free plan and the stand-in are left as they are."""
    if plan.code == PLAN_RESEARCHER:
        if trialing:
            quota = SEAT_AI_TOKENS * TRIAL_QUOTA_DAYS // PERIOD_DAYS
        else:
            quota = SEAT_AI_TOKENS * max(1, seats)
        return replace(plan, ai_tokens_per_period=quota, base_model_weight=SEAT_MODEL_BASE_WEIGHT)
    if plan.code == PLAN_PACK:
        return replace(
            plan,
            ai_tokens_per_period=SEAT_MODEL_PACK_AI_TOKENS,
            base_model_weight=SEAT_MODEL_BASE_WEIGHT,
        )
    return plan


def get_plan(code: str | None) -> Plan:
    """Unknown or missing code falls back to the free plan (the safe failure)."""
    return PLANS.get(code or "", START)


# ─── The team catalogue of docs/MONETIZATION_TEAM_SPEC.md (TEAM_BILLING_ENABLED) ───────────────
# Everything is bought by a team and counted on it: the plan, the two balances, the seats.

PLAN_TEAM_PLUS = "plus"  # Plus
PLAN_TEAM_PRO = "pro"  # Pro
# The code a one-off pack of 99 ₽ is stored under in a payment (it is not a plan)
PLAN_TEAM_PACK = "team_pack"

# The free team: ordinary tokens of the base model, renewed to exactly this on every monthly
# anniversary of the creation of the team
TEAM_FREE_TOKENS = 150_000
# The pack: Токены+ with no expiry, it can be bought again and again, also during a subscription
TEAM_PACK_PRICE_KOPECKS = 9_900
TEAM_PACK_TOKENS = 500_000
# A paid month is 30 days; the subscription quota burns at its end
TEAM_PERIOD_DAYS = 30
TEAM_YEAR_DISCOUNT_PERCENT = 12
# Токены+ for one token of a model: 0.2 for the base model, 1 for a strong one
TEAM_BASE_MODEL_WEIGHT = 0.2
TEAM_STRONG_MODEL_WEIGHT = 1.0


@dataclass(frozen=True)
class TeamPlan:
    code: str
    title: str
    price_kopecks: int
    quota_tokens: int
    # Seats with the owner; admins and editors take one each, readers are over the limit
    seats: int

    @property
    def price_year_kopecks(self) -> int:
        return self.price_kopecks * 12 * (100 - TEAM_YEAR_DISCOUNT_PERCENT) // 100


TEAM_PLANS: Mapping[str, TeamPlan] = MappingProxyType(
    {
        PLAN_TEAM_PLUS: TeamPlan(PLAN_TEAM_PLUS, "Plus", 49_900, 2_000_000, 3),
        PLAN_TEAM_PRO: TeamPlan(PLAN_TEAM_PRO, "Pro", 139_900, 6_000_000, 10),
    }
)

# A free team and a team with only a pack work for one person; who else may be invited there is
# still to be decided (spec, section 6, item 2)
TEAM_UNSUBSCRIBED_SEATS = 1


def clean_overrides(overrides: Mapping[str, Any] | None) -> dict[str, int]:
    """Only the known limits with non-negative integer values; anything else is dropped."""
    if not isinstance(overrides, Mapping):
        return {}
    return {
        key: value
        for key, value in overrides.items()
        if key in LIMIT_FIELDS
        and isinstance(value, int)
        and not isinstance(value, bool)
        and value >= 0
    }


def apply_overrides(plan: Plan, overrides: Mapping[str, Any] | None) -> Plan:
    """Per-user limits set by an administrator.

    Unknown keys and values that are not non-negative integers are ignored, so a bad value in
    the database can never widen or break the plan.
    """
    valid = clean_overrides(overrides)
    return replace(plan, **valid) if valid else plan
