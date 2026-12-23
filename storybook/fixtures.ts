import axios, { AxiosError, type AxiosAdapter } from 'axios';
import type { SurveyDetail, SurveyProject, SurveyResponseDetail, SurveyResponseItem, SurveyResults } from '../src/shared/api/surveys.api';
import type { AdminStats, AdminSurveyItem, AdminUserDetail, AdminUserRow, DiagnosticReport, DiagnosticSurvey } from '../src/types/admin';
import type { PaymentInfo, PlanInfo, PlansResponse, SubscriptionInfo, TeamBillingSummary } from '../src/types/billing';
import type { OrganizationResponse } from '../src/types/organization';
import type { UserProfile } from '../src/types/profile';

export const timestamp = '2026-11-10T10:00:00Z';
export const profile: UserProfile = {
  id: 'storybook-user', firstName: 'Анна', lastName: 'Орлова', middleName: null,
  email: 'anna@example.invalid', phoneNumber: '', avatarUrl: null, avatarColor: null,
  createdAt: timestamp, role: 'admin', emailVerified: true, emailVerificationAvailable: true,
  onboarding: { surveyCompleted: true, needsSurvey: false, dismissible: true, tourStatus: 'completed', tourStep: null },
};
export const author = {
  id: profile.id, first_name: profile.firstName, last_name: profile.lastName,
  middle_name: null, email: profile.email, avatar_url: null, avatar_color: null,
};
export const organization: OrganizationResponse = {
  id: 'team-one', name: 'Продуктовая команда', description: 'Тесты клиентского опыта',
  owner_user_id: profile.id, owner: author, members_count: 1, my_role: 'owner', plan_code: 'start',
  created_at: timestamp, updated_at: timestamp,
};
export const project: SurveyProject = {
  id: 'project-one', organization_id: organization.id, name: 'Клиентский опыт', color: 'orange',
  description: 'Обратная связь от клиентов', surveys_count: 1, created_at: timestamp, updated_at: timestamp,
};
export const field = {
  id: 'question-one', type: 'radio' as const, label: 'Удобна ли доставка?', required: true,
  options: [{ id: 'yes', label: 'Да' }, { id: 'no', label: 'Нет' }],
};
export const survey: SurveyDetail = {
  id: 'study-one', name: 'Опыт доставки', description: 'Опрос о последнем заказе',
  status: 'open', organization_id: organization.id, project_id: project.id, project_name: project.name,
  author, category_id: null, category_name: null, methodology_names: ['CSI'], questions_count: 1,
  responses_count: 2, real_responses_count: 2, last_response_at: timestamp, public_token: 'fixture-token',
  created_at: timestamp, updated_at: timestamp, anonymous: true, closes_at: null,
  methodology_meta: null, methodology_summary: null,
  pages: [{ id: 'page-one', title: 'Вопросы', fields: [field] }],
};
export const results: SurveyResults = {
  total: 2, used: 2, excluded: 0, exclude_flagged: true, median_duration_seconds: 20,
  mean_duration_seconds: 20, completion_rate: 100, first_response_at: timestamp,
  last_response_at: timestamp, responses_by_day: [{ date: '2026-11-10', count: 2 }], metrics: [],
  questions: [{
    field_id: field.id, label: field.label, type: 'radio', methodology: null, kind: 'choice',
    answered: 2, shown: 2, options: [{ label: 'Да', count: 1, percent: 50 }, { label: 'Нет', count: 1, percent: 50 }],
    mean: null, median: null, mode: null, std: null, distribution: [], samples: [],
  }],
};
const responses: SurveyResponseItem[] = field.options.map((option, index) => ({
  id: 'response-' + index, number: index + 1, submitted_at: timestamp, duration_seconds: 45 + index,
  quality_flags: null, quality_status: 'ok', answers: { [field.id]: option.id },
  preview: [{ label: field.label, text: option.label, kind: 'value' }],
}));
const responseDetails: SurveyResponseDetail = {
  ...responses[0], total: responses.length, quality_reasons: [], prev_id: null, next_id: null,
  questions: [{ id: field.id, label: field.label, type: field.type, options: field.options, methodology: null }],
};
const payment: PaymentInfo = {
  id: 'fixture-payment', plan_code: 'researcher', term: 'month', seats: 2, days: 30,
  amount_kopecks: 150000, status: 'succeeded', created_at: timestamp, paid_at: timestamp,
  refunded_kopecks: 0, is_test: true,
};
export const plan: PlanInfo = {
  code: 'start', title: 'Старт', price_month_kopecks: 0, price_year_kopecks: 0,
  limits: { max_active_surveys: 5, max_projects: 8, max_questions: 30, responses_per_period: 200, max_analyzed_responses: 200, ai_tokens_per_period: 50000 },
  features: [],
};
export const plans: PlansResponse = {
  plans: [plan], payments_enabled: false, pack: plan, pack_price_kopecks: 0, pack_days: 30,
  seat_pricing_enabled: false, max_seats: 10, addon_price_kopecks: 0, addon_tokens: 0, addon_days: 30,
};
export const subscription: SubscriptionInfo = {
  billing_enabled: true, enforced: false, plan, status: 'active', billing_interval: 'month',
  current_period_start: timestamp, current_period_end: '2027-01-01T10:00:00Z',
  trial_ends_at: null, trial_used: false, cancel_at_period_end: false,
  deletion_scheduled: false, deletion_at: null, plan_request: null, seats: 1,
  seat_window_ends_at: null, seat_window_days_left: 0,
  usage: {
    ai_tokens: { used: 9000, max: 50000 }, responses: { used: 2, max: 200 },
    active_surveys: { used: 1, max: 5 }, projects: { used: 1, max: 8 },
    locked_responses: 0, ai_extra_tokens: 0,
  },
};
export const teamBilling: TeamBillingSummary = {
  organization_id: organization.id, plan_code: 'plus', plan_title: 'Плюс',
  period_end: subscription.current_period_end, seats: 2,
  subscription: { remaining: 38000, quota: 50000, resets_at: subscription.current_period_end },
  purchased_tokens: 0, free: { remaining: 5000, quota: 10000, resets_at: null },
  ai_mode: 'paid', models: ['base', 'z-ai/glm-5.3', 'openai/gpt-5.4-mini'], features: [],
  permanent_tools: false, can_buy: true, enforced: true,
  offers: [{ kind: 'plus', title: 'Плюс', price_kopecks: 150000, tokens: 50000, seats: 2, days: 30, available: true }],
};

const emptyPage = { items: [], total: 0, next_cursor: null, next_offset: null };
const adminUser: AdminUserRow = {
  id: profile.id, first_name: profile.firstName, last_name: profile.lastName, middle_name: null,
  email: profile.email, phone_number: '', email_verified: true, created_at: timestamp, last_login_at: timestamp,
  is_active: true, ai_enabled: true, role: profile.role, plan_code: plan.code, plan_title: plan.title,
  subscription_status: 'active', plan_ends_at: null, ai_tokens_used: 9000, ai_tokens_max: 50000, ai_extra_tokens: 0,
  teams: [], surveys_count: 1, responses_count: 2, deletion_requested_at: null,
  created_survey: true, used_ai: true, onboarding: null,
};
export const adminDetail: AdminUserDetail = {
  user: adminUser,
  subscription: { ...subscription, plan_code: plan.code, plan_title: plan.title, limit_overrides: null, limits: plan.limits },
  usage: { ...subscription.usage, ai_cost_usd_30d: 0.1 },
  team_plans: [
    { kind: 'plus', title: 'Plus', price_kopecks: 49900, tokens: 2000000, seats: 3, days: 30, available: true },
    { kind: 'pro', title: 'Pro', price_kopecks: 139900, tokens: 6000000, seats: 10, days: 30, available: true },
  ],
  teams: [{
    id: organization.id, name: organization.name, role: 'owner', is_owner: true, ai_mode: 'free',
    plan_code: null, plan_title: null, plan_ends_at: null, plan_tokens: 0, plan_quota: 0, purchased_tokens: 0,
    free_tokens: 150000, free_quota: 150000, free_resets_at: null, members_count: 1, spent_30d: 0,
    user_spent_30d: 0, member_cap: null, created_at: timestamp,
  }],
  events: [], ai_usage: [], plan_requests: [], payments: [],
};
const period = { date_from: '2026-11-04', date_to: '2026-11-10', total: 40, new: 6, verified: 35, logins: 25 };
const adminStats: AdminStats = {
  dynamics: [1, 7, 30].map((days) => ({
    days, current: period, previous: { ...period, total: 34, new: 5, verified: 30, logins: 22 },
    points: [{ at: '2026-11-09', total: 37, new: 3, verified: 32, logins: 19 }, { at: '2026-11-10', total: 40, new: 3, verified: 35, logins: 25 }],
  })),
  logins_since: '2026-10-01',
  users: { total: 40, new_7d: 6, new_30d: 20, active_30d: 32, email_verified: 35, blocked: 0 },
  plans: { free: 32, trial: 2, paid: 6, past_due: 0 }, expected_monthly_revenue_kopecks: 900000,
  received_30d_kopecks: 900000, ai_cost_usd_30d: 0.1, ai_cost_rub_30d: 10, ai_cost_share_of_revenue: 0.001,
  pending_plan_requests: 0,
};
const surveyTemplate = {
  id: 'csat', name: 'Удовлетворённость клиентов — CSAT', description: 'Оцените качество сервиса',
  methodology_id: 'csat', questions_count: 1,
};
const diagnosticSurvey: DiagnosticSurvey = {
  id: 'demo-archive', name: 'Обратная связь о занятиях', status: 'archived',
  team_name: organization.name, project_name: 'Добро пожаловать', role: 'owner',
};
const diagnosticPath = '/admin/users/' + adminUser.id + '/diagnostics';
const requests: Record<string, unknown> = {
  [diagnosticPath]: [diagnosticSurvey],
  ['POST ' + diagnosticPath + '/' + diagnosticSurvey.id]: {
    survey: diagnosticSurvey, checked_at: timestamp, event: null,
    checks: [
      { key: 'access', status: 'ok', message: 'Опрос доступен. Вопросов — 12.', elapsed_ms: 11 },
      { key: 'responses', status: 'ok', message: 'Всего ответов — 16. С замечаниями — 0.', elapsed_ms: 18 },
      { key: 'analytics', status: 'error', message: 'Ошибка сервера.', elapsed_ms: 37 },
      { key: 'csv', status: 'ok', message: 'Файл CSV сформирован. Разовый пакет.', elapsed_ms: 7 },
    ],
  } satisfies DiagnosticReport,
  '/admin/plan-requests': { ...emptyPage, page: 1, page_size: 20 },
  '/admin/users': { items: [adminUser], total: 1, page: 1, page_size: 20 },
  ['/admin/users/' + adminUser.id]: adminDetail,
  '/admin/users/customer': {
    ...adminDetail,
    user: { ...adminUser, id: 'customer', role: 'user', first_name: 'Ирина', email: 'irina@example.invalid' },
  } satisfies AdminUserDetail,
  '/admin/users/empty/surveys': [],
  ['/admin/users/' + adminUser.id + '/surveys']: [{
    id: survey.id, name: survey.name, status: survey.status,
    team_id: organization.id, team_name: organization.name, project_name: project.name,
    anonymous: true, questions_count: 1, question_labels: [field.label],
    responses_count: responses.length, locked_count: 0, demo_count: 0,
    identified_count: 0, respondents_count: 0, last_response_at: timestamp, created_at: timestamp,
  }] satisfies AdminSurveyItem[],
  ['/admin/surveys/' + survey.id + '/responses']: {
    items: responses.map((row) => ({ ...row, respondent_code: null, repeats_in_survey: 0, other_surveys: 0 })),
    total: responses.length, flagged: 0, identified: 0, respondents: 0,
  },
  ...Object.fromEntries(responses.map((row, i) => ['/admin/surveys/' + survey.id + '/responses/' + row.id, {
    ...responseDetails, ...row, prev_id: responses[i - 1]?.id ?? null, next_id: responses[i + 1]?.id ?? null,
  }])),
  '/admin/stats': adminStats,
  '/auth/me': profile,
  '/auth/activation/fixture-token': { email: profile.email, first_name: profile.firstName, last_name: profile.lastName },
  '/auth/password-reset/fixture-token': {},
  'POST /auth/password-reset': {},
  'POST /auth/email-verification/fixture-token': {},
  '/auth/oauth/providers': { providers: [] },
  '/billing/ai-usage': { ...emptyPage, team_billing_enabled: false, prompt_tokens_30d: 0, completion_tokens_30d: 0, charges_30d: [] },
  '/billing/history': [],
  '/billing/payments': [payment],
  '/billing/payments/fixture-payment': payment,
  '/billing/plans': plans,
  '/billing/subscription': subscription,
  ['/billing/teams/' + organization.id]: teamBilling,
  ['/billing/teams/' + organization.id + '/payments']: [payment],
  '/join/fixture-token': { organization_id: organization.id, organization_name: organization.name, organization_description: organization.description, members_count: 1 },
  '/mcp/connections': { url: 'https://mcp.example.invalid', connections: [
    { id: 'account', client_name: 'ChatGPT', team_name: null, all_teams: true, allow_write: true, created_at: '2026-12-13T08:00:00Z' },
    { id: 'single', client_name: 'Cursor', team_name: organization.name, all_teams: false, allow_write: false, created_at: '2026-12-12T08:00:00Z' },
  ] },
  'POST /mcp/consent/preview': {
    client_name: 'Тестовый клиент', callback_host: 'example.invalid',
    teams: [{ id: organization.id, name: organization.name, can_write: true }, { id: 'second', name: 'Исследования', can_write: false }],
  },
  '/methodologies': {
    version: 'fixture', categories: [{ id: 'customer-experience', name: 'Клиентский опыт', goal: 'Оценить качество сервиса' }],
    methodologies: [{ id: 'csat', category_id: 'customer-experience', name: 'CSAT', summary: 'Оценка удовлетворённости', when_to_use: 'После доставки заказа' }],
  },
  'POST /methodologies/report': { title: 'Отчёт по методикам', markdown: '## Цель\nИзмерить удовлетворённость доставкой.', bibliography: [], has_unverified_sources: false },
  '/notifications': { items: [], unread_count: 0 },
  '/organizations/default': organization,
  '/organizations/invitations/my': [],
  '/organizations/join-requests/my': [],
  '/organizations/my': [organization],
  'POST /organizations/default': organization,
  ['/organizations/' + organization.id]: organization,
  ['/organizations/' + organization.id + '/members']: [{ id: 'member-one', user: author, role_tag: 'owner', joined_at: timestamp }],
  ['/organizations/' + organization.id + '/invitations']: [],
  ['/organizations/' + organization.id + '/join-requests']: [],
  ['/organizations/' + organization.id + '/join-link']: { enabled: false, token: null, url: null },
  '/survey-projects': [project],
  '/public/surveys/fixture-token': { ...survey, organization_name: organization.name },
  'POST /public/surveys/fixture-token/responses': {},
  ['/survey-projects/' + project.id]: project,
  '/survey-templates': [surveyTemplate],
  'POST /survey-templates/recommend': [{ ...surveyTemplate, reason: 'Оценка покажет, насколько клиенты довольны сервисом, а открытый вопрос поможет понять причину.' }],
  '/survey-templates/csat': { ...surveyTemplate, pages: survey.pages, methodology_meta: {} },
  'POST /surveys/from-template': { ...survey, name: surveyTemplate.name, status: 'draft' },
  '/surveys': [survey],
  '/surveys/counts': { all: 1, mine: 1, open: 1, draft: 0, closed: 0, archived: 0 },
  ['/surveys/' + survey.id]: survey,
  ['/surveys/' + survey.id + '/responses']: { items: responses, total: responses.length, flagged: 0 },
  ['/surveys/' + survey.id + '/responses/' + responseDetails.id]: responseDetails,
  ['/surveys/' + survey.id + '/results']: results,
  ['/surveys/' + survey.id + '/ai-summary']: null,
  ['/surveys/' + survey.id + '/external-analyses']: {
    items: [{ id: 'report-one', title: 'Опыт доставки', body: 'Респонденты предложили точнее обозначать время доставки.', client_name: 'Тестовый клиент', created_at: timestamp }],
    next_offset: null,
  },
};

requests['/admin/users/customer/surveys'] = requests['/admin/users/' + adminUser.id + '/surveys'];

const adapter: AxiosAdapter = async (config) => {
  const path = config.url?.split('?')[0] ?? '';
  const method = config.method?.toUpperCase() ?? 'GET';
  const methodPath = method + ' ' + path;
  const key = Object.hasOwn(requests, methodPath) ? methodPath : method === 'GET' ? path : '';
  const found = Object.hasOwn(requests, key);
  const response = {
    data: found ? structuredClone(requests[key]) : { detail: 'Для этого запроса нет примера Storybook' },
    status: found ? 200 : 404,
    statusText: found ? 'OK' : 'Not Found',
    headers: {},
    config,
  };
  if (!found) throw new AxiosError(response.statusText, AxiosError.ERR_BAD_REQUEST, config, undefined, response);
  return response;
};

// Runs before the preview imports the application's API clients, including the anonymous one.
axios.defaults.adapter = adapter;
