/** Shapes of the administrator API (backend/app/schemas/admin.py); the server speaks snake_case */

import type { SurveyResponseItem, SurveyStatus } from '../shared/api/surveys.api';
import type { TeamOfferInfo } from './billing';

export type AdminTier = 'free' | 'paid' | 'trial' | 'past_due';

export interface DiagnosticSurvey {
  id: string;
  name: string;
  status: SurveyStatus;
  team_name: string;
  project_name: string;
  role: string;
}

export interface DiagnosticReport {
  survey: DiagnosticSurvey;
  checked_at: string;
  checks: {
    key: 'access' | 'responses' | 'analytics' | 'csv';
    status: 'ok' | 'blocked' | 'error';
    message: string;
    elapsed_ms: number;
  }[];
  event: AdminEvent | null;
}

export type AdminSortField = 'created_at' | 'last_login_at' | 'email' | 'name' | 'plan_ends_at';

export type PlanRequestStatus = 'pending' | 'approved' | 'rejected';

/** One team of the person with the balances the team keeps (the team model) */
export interface AdminTeamBalance {
  id: string;
  name: string;
  /** owner / admin / editor / reader: the role of this person in the team */
  role: string;
  is_owner: boolean;
  /** paid / free / suspended: which balance pays for the AI now */
  ai_mode: string;
  /** null: the team is on the free tokens */
  plan_code: 'plus' | 'pro' | null;
  plan_title: string | null;
  plan_ends_at: string | null;
  /** Токены+ left of the paid month and its quota */
  plan_tokens: number;
  plan_quota: number;
  /** Токены+ left in the packs */
  purchased_tokens: number;
  /** Free tokens of the monthly cycle: what is left and the allowance */
  free_tokens: number;
  free_quota: number;
  free_resets_at: string | null;
}

/** What the person answered in the sign-up questionnaire: codes, see onboardingOptions.ts */
export interface AdminOnboarding {
  occupation: string | null;
  occupation_other: string | null;
  /** One answer in the current questionnaire, possibly several in the first one */
  purposes: string[];
  purpose_other: string | null;
  source: string | null;
  source_other: string | null;
  completed_at: string | null;
}

export interface AdminUserRow {
  id: string;
  first_name: string;
  last_name: string;
  middle_name: string | null;
  email: string;
  phone_number: string;
  email_verified: boolean;
  created_at: string;
  last_login_at: string | null;
  is_active: boolean;
  ai_enabled: boolean;
  role: string;
  plan_code: string;
  plan_title: string;
  /** active, trialing, past_due or expired — as it really applies now */
  subscription_status: string;
  plan_ends_at: string | null;
  ai_tokens_used: number;
  ai_tokens_max: number;
  /** Токены+ left in the packs (the team model), on top of the quota */
  ai_extra_tokens: number;
  /** Every team of the person with its own tokens; empty while the team model is off */
  teams: AdminTeamBalance[];
  surveys_count: number;
  responses_count: number;
  deletion_requested_at: string | null;
  /** Made a survey of their own (the sample survey of a new workspace does not count) */
  created_survey: boolean;
  /** Ran any AI action at least once */
  used_ai: boolean;
  /** null: the questionnaire was not answered */
  onboarding: AdminOnboarding | null;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface AdminUsersQuery {
  q?: string;
  tier?: AdminTier;
  email_verified?: boolean;
  is_active?: boolean;
  created_survey?: boolean;
  used_ai?: boolean;
  sort: AdminSortField;
  direction: 'asc' | 'desc';
  page: number;
  page_size: number;
}

export interface AdminLimits {
  max_active_surveys: number;
  max_projects: number;
  max_questions: number;
  responses_per_period: number;
  max_analyzed_responses: number;
  ai_tokens_per_period: number;
}

export type LimitOverrides = Partial<AdminLimits>;

export interface AdminSubscription {
  plan_code: string;
  plan_title: string;
  status: string;
  billing_interval: string;
  current_period_start: string;
  current_period_end: string;
  trial_ends_at: string | null;
  trial_used: boolean;
  cancel_at_period_end: boolean;
  limit_overrides: LimitOverrides | null;
  limits: AdminLimits;
}

export interface UsageMetric {
  used: number;
  max: number;
}

export interface AdminUsage {
  ai_tokens: UsageMetric;
  responses: UsageMetric;
  active_surveys: UsageMetric;
  projects: UsageMetric;
  locked_responses: number;
  ai_cost_usd_30d: number;
}

export interface AdminEvent {
  id: string;
  kind: string;
  payload: Record<string, unknown> | null;
  actor_user_id: string | null;
  actor_email: string | null;
  created_at: string;
}

export interface AdminAiLogRow {
  id: string;
  action: string;
  calls: number;
  model: string | null;
  prompt_tokens: number;
  completion_tokens: number;
  cost_usd: number | null;
  status: string;
  survey_id: string | null;
  created_at: string;
}

export interface AdminPlanRequest {
  assignee_id?: string | null;
  id: string;
  user_id: string;
  user_email: string;
  user_name: string;
  plan_code: string;
  billing_interval: string;
  contact: string;
  comment: string | null;
  status: PlanRequestStatus;
  created_at: string;
  processed_at: string | null;
  decision_note: string | null;
}

export interface AdminPayment {
  id: string;
  term: string;
  amount_kopecks: number;
  status: string;
  /** The id in the YooKassa cabinet, to find the payment there */
  provider_payment_id: string | null;
  created_at: string;
  paid_at: string | null;
  refunded_kopecks: number;
  failure_reason: string | null;
  is_test: boolean;
}

/** A team in the card of the person: the balances and what was spent */
export interface AdminUserTeam extends AdminTeamBalance {
  members_count: number;
  /** What all the members took from the team in 30 days */
  spent_30d: number;
  /** The share of this person */
  user_spent_30d: number;
  member_cap: number | null;
  created_at: string;
}

/** A survey of the person, for the administrator's list */
export interface AdminSurveyItem {
  id: string;
  name: string;
  status: SurveyStatus;
  team_id: string;
  team_name: string;
  project_name: string;
  anonymous: boolean;
  questions_count: number;
  question_labels: string[];
  /** All that came in, with those kept back by the owner's quota and the made-up ones */
  responses_count: number;
  locked_count: number;
  demo_count: number;
  /** Responses that carry the key of a browser, and how many different browsers sent them */
  identified_count: number;
  respondents_count: number;
  last_response_at: string | null;
  created_at: string;
}

/** A response in the administrator's list, with who sent it as far as it is known */
export interface AdminResponseItem extends SurveyResponseItem {
  /** Short code of the browser (Р-4F2A91); null: the response has no key */
  respondent_code: string | null;
  /** Responses of this browser in this survey, this one included */
  repeats_in_survey: number;
  /** Other surveys this browser has answered */
  other_surveys: number;
}

export interface AdminResponsesPage {
  total: number;
  flagged: number;
  /** In the whole survey: responses with a key and different browsers among them */
  identified: number;
  respondents: number;
  items: AdminResponseItem[];
}

export interface AdminUserDetail {
  user: AdminUserRow;
  subscription: AdminSubscription;
  usage: AdminUsage;
  /** Empty while the team model is off */
  teams: AdminUserTeam[];
  team_plans: (TeamOfferInfo & { kind: 'plus' | 'pro' })[];
  events: AdminEvent[];
  ai_usage: AdminAiLogRow[];
  plan_requests: AdminPlanRequest[];
  payments: AdminPayment[];
}

export interface AdminUserPatch {
  is_active?: boolean;
  ai_enabled?: boolean;
  role?: 'user' | 'admin';
}

export interface AdminGrantPayload {
  organization_id: string;
  plan: 'plus' | 'pro';
  term: 'month' | 'year';
  expected_period_end: string | null;
  note?: string;
}

export interface AdminPeriodCounts {
  /** The first and the last Moscow day of the period, YYYY-MM-DD */
  date_from: string;
  date_to: string;
  /** How many people there were at the end of the period */
  total: number;
  new: number;
  verified: number;
  /** People who signed in; null when the journal does not cover the whole period */
  logins: number | null;
}

/** One hour of a one-day period, or one day of a longer one */
export interface AdminPoint {
  at: string;
  total: number;
  new: number;
  verified: number;
  /** null before the journal of sign-ins began */
  logins: number | null;
}

export interface AdminUserDynamics {
  days: number;
  current: AdminPeriodCounts;
  /** The same number of days right before */
  previous: AdminPeriodCounts;
  /** The line of the current period */
  points: AdminPoint[];
}

export interface AdminStats {
  dynamics: AdminUserDynamics[];
  /** The day the journal of sign-ins began, YYYY-MM-DD */
  logins_since: string | null;
  users: {
    total: number;
    new_7d: number;
    new_30d: number;
    active_30d: number;
    email_verified: number;
    blocked: number;
  };
  plans: { free: number; trial: number; paid: number; past_due: number };
  expected_monthly_revenue_kopecks: number;
  /** What was really paid online in the last 30 days, refunds taken off */
  received_30d_kopecks: number;
  ai_cost_usd_30d: number;
  ai_cost_rub_30d: number;
  /** A ratio: 0.12 is twelve percent of the expected revenue; null while there is no revenue */
  ai_cost_share_of_revenue: number | null;
  pending_plan_requests: number;
}
