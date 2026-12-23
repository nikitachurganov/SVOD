import uuid
from datetime import date, datetime
from typing import Any, Literal

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, field_validator

from app.schemas.billing import PlanLimits, TeamOfferInfo, UsageMetric
from app.schemas.survey import SurveyResponseItem


class AdminTeamBalance(BaseModel):
    """One team of the person with the balances the team keeps (the team model).

    The tokens belong to the team, not to the person. The free tokens (``free_*``) are the ordinary
    ones, renewed every month; Токены+ are the paid month (``plan_*``) and the packs.
    """

    id: uuid.UUID
    name: str
    # owner / admin / editor / reader: the role of this person in the team
    role: str
    is_owner: bool
    # paid / free / suspended: which balance pays for the AI now
    ai_mode: str
    # The running paid plan of the team; None: the team is on the free tokens
    plan_code: str | None = None
    plan_title: str | None
    plan_ends_at: datetime | None
    # Токены+ left of the paid month and its quota; 0 when there is no paid month
    plan_tokens: int
    plan_quota: int
    # Токены+ left in the packs, no expiry
    purchased_tokens: int
    # Free tokens of the monthly cycle: what is left and the allowance
    free_tokens: int
    free_quota: int
    free_resets_at: datetime | None


class AdminOnboarding(BaseModel):
    """What the person answered in the sign-up questionnaire: the codes and the text next to «Другое»."""

    occupation: str | None
    occupation_other: str | None
    # One answer in the current questionnaire, possibly several in the first one
    purposes: list[str]
    purpose_other: str | None
    source: str | None
    source_other: str | None
    completed_at: datetime | None


class AdminUserRow(BaseModel):
    """One line of the user table. The password hash and tokens never get here."""

    id: uuid.UUID
    first_name: str
    last_name: str
    middle_name: str | None
    email: str
    phone_number: str
    email_verified: bool
    created_at: datetime
    last_login_at: datetime | None
    is_active: bool
    ai_enabled: bool
    role: str
    plan_code: str
    plan_title: str
    # Plan status as it really applies now: active, trialing, past_due or expired
    subscription_status: str
    plan_ends_at: datetime | None
    ai_tokens_used: int
    ai_tokens_max: int
    # Токены+ left in the packs (the team model); the quota above does not include them
    ai_extra_tokens: int = 0
    # Every team of the person with its own tokens; empty while the team model is off
    teams: list[AdminTeamBalance] = []
    surveys_count: int
    responses_count: int
    deletion_requested_at: datetime | None
    # Made at least one survey of their own (the sample survey of a new workspace does not count)
    created_survey: bool = False
    # Ran any AI action at least once
    used_ai: bool = False
    # None: the questionnaire was not answered
    onboarding: AdminOnboarding | None = None


class AdminUserList(BaseModel):
    items: list[AdminUserRow]
    total: int
    page: int
    page_size: int


class AdminLimits(PlanLimits):
    """The limits the administrator may override for one person: the same as the plan's."""


class AdminSubscription(BaseModel):
    plan_code: str
    plan_title: str
    status: str
    billing_interval: str
    current_period_start: datetime
    current_period_end: datetime
    trial_ends_at: datetime | None
    trial_used: bool
    cancel_at_period_end: bool
    # What the administrator set for this person on top of the plan
    limit_overrides: dict[str, int] | None
    # The limits that apply now (the plan with the overrides)
    limits: AdminLimits
    # Seats of the team and the 7-day window after the first payment (docs/TARIFFS_FINAL.md §4.3)
    seats: int = 1
    kit_extra_seats: int = 2
    first_paid_at: datetime | None = None
    seat_window_ends_at: datetime | None = None


class AdminUsage(BaseModel):
    ai_tokens: UsageMetric
    responses: UsageMetric
    active_surveys: UsageMetric
    projects: UsageMetric
    locked_responses: int
    # Токены+ left in the extra packs and bonuses
    ai_extra_tokens: int = 0
    # Real AI spending of the last 30 days, in dollars
    ai_cost_usd_30d: float


class AdminEvent(BaseModel):
    id: uuid.UUID
    kind: str
    payload: dict[str, Any] | None
    actor_user_id: uuid.UUID | None
    actor_email: str | None
    created_at: datetime


class AdminAiLogRow(BaseModel):
    id: uuid.UUID
    action: str
    calls: int
    model: str | None
    prompt_tokens: int
    completion_tokens: int
    cost_usd: float | None
    status: str
    survey_id: uuid.UUID | None
    created_at: datetime


class AdminPlanRequest(BaseModel):
    assignee_id: uuid.UUID | None = None
    id: uuid.UUID
    user_id: uuid.UUID
    user_email: str
    user_name: str
    plan_code: str
    billing_interval: str
    contact: str
    comment: str | None
    status: str
    created_at: datetime
    processed_at: datetime | None
    decision_note: str | None


class AdminPlanRequestList(BaseModel):
    items: list[AdminPlanRequest]
    total: int
    page: int
    page_size: int


class AdminPayment(BaseModel):
    id: uuid.UUID
    term: str
    amount_kopecks: int
    status: str
    # The id in the YooKassa cabinet, to find the payment there
    provider_payment_id: str | None
    created_at: datetime
    paid_at: datetime | None
    refunded_kopecks: int
    failure_reason: str | None
    is_test: bool


class AdminUserTeam(AdminTeamBalance):
    """A team in the card of the person: the balances and what was spent.

    ``spent_30d`` is what all the members took from the team in 30 days, ``user_spent_30d`` is the
    share of this person.
    """

    members_count: int
    spent_30d: int
    user_spent_30d: int
    # The personal cap the owner set for this person in the team; None: no cap
    member_cap: int | None
    created_at: datetime


class DiagnosticSurvey(BaseModel):
    id: uuid.UUID
    name: str
    status: str
    team_name: str
    project_name: str
    role: str


class DiagnosticCheck(BaseModel):
    key: Literal["access", "responses", "analytics", "csv"]
    status: Literal["ok", "blocked", "error"]
    message: str
    elapsed_ms: int


class DiagnosticReport(BaseModel):
    survey: DiagnosticSurvey
    checked_at: datetime
    checks: list[DiagnosticCheck]
    event: AdminEvent | None = None


class AdminSurveyItem(BaseModel):
    """A survey of the person, for the administrator's list."""

    id: uuid.UUID
    name: str
    status: str
    team_id: uuid.UUID
    team_name: str
    project_name: str
    anonymous: bool
    questions_count: int
    question_labels: list[str]
    # All the responses that came in, with those kept back by the owner's quota and the made-up ones
    responses_count: int
    locked_count: int
    demo_count: int
    # Responses that carry the key of a browser, and how many different browsers sent them
    identified_count: int
    respondents_count: int
    last_response_at: datetime | None
    created_at: datetime


class AdminResponseItem(SurveyResponseItem):
    """A response in the administrator's list, with who sent it as far as it is known."""

    # Short code of the browser (Р-4F2A91); None: the response has no key
    respondent_code: str | None = None
    # Responses of this browser in this survey, this one included
    repeats_in_survey: int = 0
    # Other surveys this browser has answered
    other_surveys: int = 0


class AdminResponsesPage(BaseModel):
    total: int
    flagged: int
    # In the whole survey: responses with a key and different browsers among them
    identified: int
    respondents: int
    items: list[AdminResponseItem]


class AdminUserDetail(BaseModel):
    user: AdminUserRow
    subscription: AdminSubscription
    usage: AdminUsage
    # Every team of the person with its own tokens; empty while the team model is off
    teams: list[AdminUserTeam] = []
    team_plans: list[TeamOfferInfo] = []
    events: list[AdminEvent]
    ai_usage: list[AdminAiLogRow]
    plan_requests: list[AdminPlanRequest]
    payments: list[AdminPayment] = []


class AdminUserPatch(BaseModel):
    is_active: bool | None = None
    ai_enabled: bool | None = None
    # The platform role: "admin" opens the administrator's pages, "user" takes them away
    role: Literal["user", "admin"] | None = None


class AdminTeamGrantRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    organization_id: uuid.UUID
    plan: Literal["plus", "pro"]
    term: Literal["month", "year"]
    expected_period_end: AwareDatetime | None
    note: str | None = Field(default=None, max_length=500)


class AdminGrantRequest(BaseModel):
    """Give a paid plan: for a term in days or until a date, optionally with personal limits."""

    model_config = ConfigDict(extra="forbid")
    plan: str = "researcher"
    days: int | None = Field(default=None, ge=1, le=3650)
    until: datetime | None = None
    note: str | None = Field(default=None, max_length=500)
    limit_overrides: dict[str, int] | None = None
    # Seats of the team to record (the Researcher plan); empty leaves them as they are
    seats: int | None = Field(default=None, ge=1, le=100)

    @field_validator("note")
    @classmethod
    def _strip_note(cls, value: str | None) -> str | None:
        return value.strip() or None if value else None


class AdminTokenPackRequest(BaseModel):
    """Give a block of Токены+ with its own expiry: a compensation, a gift, a paid-by-invoice pack."""

    tokens: int = Field(ge=1, le=50_000_000)
    days: int = Field(default=90, ge=1, le=365)
    note: str | None = Field(default=None, max_length=500)

    @field_validator("note")
    @classmethod
    def _strip_note(cls, value: str | None) -> str | None:
        return value.strip() or None if value else None


class AdminApproveRequest(BaseModel):
    # Empty: the term follows the request (a month, a year or the one-off pack)
    days: int | None = Field(default=None, ge=1, le=3650)
    note: str | None = Field(default=None, max_length=500)

    @field_validator("note")
    @classmethod
    def _strip_note(cls, value: str | None) -> str | None:
        return value.strip() or None if value else None


class AdminRejectRequest(BaseModel):
    reason: str | None = Field(default=None, max_length=500)

    @field_validator("reason")
    @classmethod
    def _strip_reason(cls, value: str | None) -> str | None:
        return value.strip() or None if value else None


class AdminUserStats(BaseModel):
    total: int
    new_7d: int
    new_30d: int
    active_30d: int
    email_verified: int
    blocked: int


class AdminTierStats(BaseModel):
    free: int
    trial: int
    paid: int
    past_due: int


class AdminPeriodCounts(BaseModel):
    """One period of a chart: its first and last day, what happened in it, the total at its end."""

    date_from: date
    date_to: date
    total: int
    new: int
    verified: int
    # People who signed in; None when the journal does not cover the whole period
    logins: int | None


class AdminPoint(BaseModel):
    """One hour (of a one-day period) or one day of a line chart, in Moscow time."""

    at: datetime
    total: int
    new: int
    verified: int
    # None before the journal of sign-ins began
    logins: int | None


class AdminUserDynamics(BaseModel):
    days: int
    current: AdminPeriodCounts
    previous: AdminPeriodCounts
    points: list[AdminPoint]


class AdminStats(BaseModel):
    users: AdminUserStats
    dynamics: list[AdminUserDynamics] = []
    # The day the journal of sign-ins began; None while it is empty
    logins_since: date | None = None
    plans: AdminTierStats
    # Monthly income expected from the paid plans that run now (trials excluded), in kopecks;
    # a plan given by hand counts at the monthly price
    expected_monthly_revenue_kopecks: int
    # What was really paid online in the last 30 days, refunds taken off, in kopecks
    received_30d_kopecks: int = 0
    # AI spending of the last 30 days, in dollars and in roubles at the configured rate
    ai_cost_usd_30d: float
    ai_cost_rub_30d: float
    # The share of the expected revenue the AI takes; None while there is no revenue
    ai_cost_share_of_revenue: float | None
    pending_plan_requests: int
