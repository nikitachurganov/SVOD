import api from '../lib/api';
import { trackBeginCheckout } from '../analytics/goals';
import type {
  AiUsagePage,
  CheckoutResponse,
  PaymentInfo,
  PlanRequestInfo,
  PlanRequestPayload,
  PlanRequestTerm,
  PlansResponse,
  QuoteResponse,
  QuoteTerm,
  SeatAdditionQuote,
  SubscriptionHistoryItem,
  SubscriptionInfo,
  TeamBillingSummary,
  TeamPaymentInfo,
} from '../../types/billing';

let plansRequest: Promise<PlansResponse> | null = null;

/** The catalogue changes with a release, not during a visit: it is fetched once per page load */
export const getPlans = (): Promise<PlansResponse> => {
  if (!plansRequest) {
    plansRequest = api
      .get<PlansResponse>('/billing/plans')
      .then(({ data }) => data)
      .catch((err) => {
        plansRequest = null;
        throw err;
      });
  }
  return plansRequest;
};

export const getSubscription = async (): Promise<SubscriptionInfo> => {
  const { data } = await api.get<SubscriptionInfo>('/billing/subscription');
  return data;
};

export const startTrial = async (): Promise<SubscriptionInfo> => {
  const { data } = await api.post<SubscriptionInfo>('/billing/trial');
  return data;
};

export const cancelSubscription = async (): Promise<SubscriptionInfo> => {
  const { data } = await api.post<SubscriptionInfo>('/billing/cancel');
  return data;
};

export const resumeSubscription = async (): Promise<SubscriptionInfo> => {
  const { data } = await api.post<SubscriptionInfo>('/billing/resume');
  return data;
};

/** Starts an online payment; the answer is the provider's page to send the person to */
/** The page the provider sends the person back to: a team's people or the plans (the server knows no other) */
export type ReturnPage = 'participants' | 'plans';

export const createCheckout = async (
  term: PlanRequestTerm,
  seats?: number,
  returnTo?: ReturnPage,
): Promise<CheckoutResponse> => {
  const { data } = await api.post<CheckoutResponse>('/billing/checkout', {
    term,
    ...(seats && seats > 1 ? { seats } : {}),
    ...(returnTo ? { return_to: returnTo } : {}),
  });
  trackBeginCheckout(data.payment_id, { plan: term, seats });
  return data;
};

/** The price of a team for a month or a year, from the same calculator as the payment */
export const getQuote = async (term: QuoteTerm, seats: number): Promise<QuoteResponse> => {
  const { data } = await api.get<QuoteResponse>('/billing/quote', { params: { term, seats } });
  return data;
};

/** What the extra seats cost now; the same sum the payment is made for */
export const getSeatAdditionQuote = async (seats: number): Promise<SeatAdditionQuote> => {
  const { data } = await api.get<SeatAdditionQuote>('/billing/seats/quote', { params: { seats } });
  return data;
};

/** Pays for more seats in the middle of the period; `seats` is how many the team has afterwards */
export const addSeats = async (seats: number, returnTo?: ReturnPage): Promise<CheckoutResponse> => {
  const { data } = await api.post<CheckoutResponse>('/billing/seats', {
    seats,
    ...(returnTo ? { return_to: returnTo } : {}),
  });
  trackBeginCheckout(data.payment_id, { plan: 'seats_add', seats });
  return data;
};

/** Buys the extra pack of Токены+ on top of a running plan */
export const buyAddon = async (): Promise<CheckoutResponse> => {
  const { data } = await api.post<CheckoutResponse>('/billing/addon');
  trackBeginCheckout(data.payment_id, { plan: 'addon' });
  return data;
};

export const getPayment = async (paymentId: string): Promise<PaymentInfo> => {
  const { data } = await api.get<PaymentInfo>(`/billing/payments/${paymentId}`);
  return data;
};

export const getSubscriptionHistory = async (): Promise<SubscriptionHistoryItem[]> => {
  const { data } = await api.get<SubscriptionHistoryItem[]>('/billing/history');
  return data;
};

export const getAiUsage = async (
  organizationId: string | undefined, cursor: string | null, signal: AbortSignal,
): Promise<AiUsagePage> => {
  const { data } = await api.get<AiUsagePage>('/billing/ai-usage', {
    params: { organization_id: organizationId, cursor },
    signal,
  });
  return data;
};

export const listPayments = async (page=1): Promise<PaymentInfo[]> => {
  const { data } = await api.get<PaymentInfo[]>('/billing/payments',{params:{page}});
  return data;
};

export const createPlanRequest = async (payload: PlanRequestPayload): Promise<PlanRequestInfo> => {
  const { data } = await api.post<PlanRequestInfo>('/billing/plan-requests', payload);
  return data;
};

/** The plan, both balances and the rights of one team; 409 team_billing_disabled while the model is off */
export const getTeamBilling = async (organizationId: string): Promise<TeamBillingSummary> => {
  const { data } = await api.get<TeamBillingSummary>(`/billing/teams/${organizationId}`);
  return data;
};

/** The purchases of a team that went through (its owner sees them) */
export const listTeamPayments = async (organizationId: string,page=1): Promise<TeamPaymentInfo[]> => {
  const { data } = await api.get<TeamPaymentInfo[]>(`/billing/teams/${organizationId}/payments`,{params:{page}});
  return data;
};

/** The server prices the team offer and term. Packs always use one-off checkout. */
export const createTeamCheckout = async (
  organizationId: string,
  kind: string,
  returnTo?: ReturnPage,
  term: QuoteTerm = 'month',
): Promise<CheckoutResponse> => {
  const { data } = await api.post<CheckoutResponse>(`/billing/teams/${organizationId}/checkout`, {
    kind,
    ...(kind !== 'pack' ? { term } : {}),
    ...(returnTo ? { return_to: returnTo } : {}),
  });
  trackBeginCheckout(data.payment_id, { plan: kind });
  return data;
};

/** The server explains its refusals in `detail.message` (Russian) or by `detail.code`; the fallback is the last resort */
export const billingActionError = (err: unknown, fallback: string): string => {
  const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (typeof detail === 'string' && /[а-яё]/i.test(detail)) return detail;
  if (detail && typeof detail === 'object') {
    const { message, code } = detail as { message?: unknown; code?: unknown };
    if (typeof message === 'string') return message;
    switch (code) {
      case 'plan_request_pending':
        return 'Заявка уже отправлена: мы свяжемся с вами по указанному контакту.';
      case 'trial_used':
        return 'Пробный период уже использован.';
      case 'already_subscribed':
        return 'У вас уже подключён платный тариф.';
      case 'nothing_to_cancel':
      case 'nothing_to_resume':
        return 'Сейчас нет платного тарифа, с которым это можно сделать.';
      case 'deletion_scheduled':
        return 'Аккаунт запланирован к удалению: отменить удаление можно в разделе «Профиль».';
      case 'billing_disabled':
        return 'Тарифы пока не включены.';
      case 'payments_disabled':
        return 'Онлайн-оплата пока не подключена. Оставьте заявку, и мы выставим счёт.';
      case 'team_billing_enabled':
        return 'Тарифы теперь подключаются для команды: откройте страницу «Тарифы».';
      case 'billing_forbidden':
        return 'Оплачивает владелец команды.';
      case 'plan_change_unavailable':
        return 'У команды уже действует другой тариф. Смена тарифа пока недоступна.';
      case 'ai_suspended':
        return 'Токены+ закончились. ИИ заработает после докупки пакета или нового месяца подписки.';
      case 'seats_unavailable':
        return 'Покупка мест пока недоступна.';
      case 'invalid_seats':
        return 'Выберите от 2 до 10 мест. Для большей команды напишите нам.';
      case 'no_active_subscription':
        return 'Сначала подключите платный тариф: места добавляются к действующей подписке.';
      case 'seats_by_request':
        return 'Для этой подписки места добавляются по заявке: напишите нам.';
      case 'nothing_to_pay':
        return 'Сейчас доплачивать нечего: подписка уже оплачена за нужное число мест.';
      case 'addon_unavailable':
        return 'Дополнительный пакет пока недоступен.';
      case 'payment_provider_unavailable':
      case 'payment_provider_rejected':
        return 'Не удалось создать платёж. Попробуйте позже или оставьте заявку.';
      default:
        break;
    }
  }
  return fallback;
};

import type {RefundBrief,Ticket} from '@/types/support'
import type {Paged} from '@/types/admin'
export const requestRefund=(id:string,body:object)=>api.post<RefundBrief>('/billing/payments/'+id+'/refund-requests',body,{timeout:15000}).then(r=>r.data)
export const myRefunds=(page=1,payment_id?:string)=>api.get<Paged<Ticket>>('/billing/refund-requests',{params:{page,payment_id}}).then(r=>r.data)
export const myRefund=(id:string)=>api.get<Ticket>('/billing/refund-requests/'+id).then(r=>r.data)
export const replyToRefund=(id:string,body:object)=>api.post<RefundBrief>('/billing/refund-requests/'+id+'/replies',body,{timeout:15000}).then(r=>r.data)
