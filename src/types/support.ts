import type { SurveyDetail } from '@/shared/api/surveys.api';

export interface Receipt {
  id: string;
  plan_code: string;
  term: string;
  amount_kopecks: number;
  refunded_kopecks: number;
  currency?: string;
  status: string;
  created_at: string;
  paid_at: string | null;
  provider_payment_id?: string | null;
  organization_name?: string | null;
  organization_id?: string | null;
}
export interface RefundBrief {
  id: string;
  number: number;
  status: string;
  version: number;
  submitted_at: string;
}
export interface RefundAvailability {
  can_request_refund?: boolean;
  refund_restriction?: string | null;
  refund_request?: RefundBrief | null;
  organization_name?: string | null;
  provider_payment_id?: string | null;
  currency?: string;
}
export interface Ticket extends RefundBrief {
  full_name: string;
  reason: string;
  payment: Receipt;
  amount_kopecks: number | null;
  first_reply_at: string | null;
  assignee_id?: string;
  customer_id?: string;
  email?: string;
  source?: string;
  waiting_seconds?: number;
  refund_id?: string;
  events?: Array<{
    created_at: string;
    actor_id?: string;
    public?: boolean;
    message: string;
    action: string;
    status: string;
    amount_kopecks: number | null;
  }>;
}
export interface Support {
  view: boolean;
  payments: boolean;
  refunds: boolean;
  telegram: boolean;
  new: number;
  user_id: string;
  admins: Array<{ id: string; name: string }>;
}
export interface Audit {
  note?: string;
  id: string;
  created_at: string;
  channel: string;
  event: string;
  object_id: string | null;
  actor_id: string | null;
  actor_name?: string | null;
  customer_id: string | null;
  customer_name?: string | null;
  ticket_number?: number | null;
  result: string;
  reason: string | null;
  request_id: string;
}
export interface Payment extends Receipt {
  account_email?: string;
  payer_name: string;
  payer_email: string;
  user_id: string | null;
  organization: string;
  purchase_model: string;
  seats: number;
  applied_at: string | null;
  failure_reason: string;
  check_error: string;
  is_test: boolean;
  refunded_at: string | null;
  team_review_by: string;
  team_review_note: string;
  checks: Audit[];
  requests: RefundBrief[];
  refunds: Array<{ provider_id: string; status: string; amount_kopecks: number; checked_at: string }>;
}
export interface Totals {
  currency: string;
  count: number;
  amount_kopecks: number;
  refunded_kopecks: number;
  net_kopecks: number;
}
export interface Delivery {
  id: string;
  channel: string;
  event_key: string;
  attempts: number;
  next_try: string | null;
  result: string;
  created_at: string;
}
export interface Telegram {
  linked: boolean;
  enabled: boolean;
  telegram_id?: string;
  code?: string;
  code_valid?: boolean;
  events: Record<string, string>;
  preferences: string[];
}
export interface ViewSession {
  id: string;
  session: string;
  expires_at: string;
  customer_id: string;
}
export interface Projection {
  name: string;
  request_id: string;
  expires_at: string;
  server_time: string;
  teams: Array<{ id: string; name: string; token_plus_limit: number | null; token_plus_used: number }>;
  team_id: string;
  role: string;
  can_edit: boolean;
  ai_enabled: boolean;
  plan: { title: string; code: string; features: string[]; limits: Record<string, number> };
  balance: { used?: number; limit?: number; extra?: number };
  enforced: boolean;
  projects?: Array<{ id: string; name: string }>;
  surveys?: Array<{ id: string; name: string; status: string; project_id: string }>;
  survey?: Pick<SurveyDetail, 'pages' | 'status' | 'name' | 'anonymous' | 'closes_at'>;
  payments?: Receipt[];
  can_filter?: boolean;
  results?: {
    total: number;
    used: number;
    excluded: number;
    exclude_flagged: boolean;
    completion_rate: number | null;
    metrics?: Array<{ id: string; name: string; value: number; unit: string; n: number }>;
    questions: Array<{
      options?: Array<{ label: string; count: number; percent: number }>;
      label: string;
      answered: number;
      shown: number;
      mean: number | null;
    }>;
  };
}
