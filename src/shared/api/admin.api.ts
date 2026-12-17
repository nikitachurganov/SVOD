import api from '../lib/api';
import type { SurveyResponseDetail } from './surveys.api';
import type {
  AdminGrantPayload,
  AdminPlanRequest,
  AdminResponsesPage,
  AdminStats,
  AdminSurveyItem,
  AdminUserDetail,
  AdminUserPatch,
  AdminUserRow,
  AdminUsersQuery,
  DiagnosticReport,
  DiagnosticSurvey,
  Paged,
  PlanRequestStatus,
} from '../../types/admin';

type UserFilters = Omit<AdminUsersQuery, 'page' | 'page_size'>;

/** The filters and the order of the table as query parameters; the export takes the same */
const filterParams = (query: UserFilters): Record<string, string | number | boolean> => {
  const params: Record<string, string | number | boolean> = {
    sort: query.sort,
    direction: query.direction,
  };
  if (query.q) params.q = query.q;
  if (query.tier) params.tier = query.tier;
  if (query.email_verified !== undefined) params.email_verified = query.email_verified;
  if (query.is_active !== undefined) params.is_active = query.is_active;
  if (query.created_survey !== undefined) params.created_survey = query.created_survey;
  if (query.used_ai !== undefined) params.used_ai = query.used_ai;
  return params;
};

export const listAdminUsers = async (query: AdminUsersQuery): Promise<Paged<AdminUserRow>> => {
  const params = { ...filterParams(query), page: query.page, page_size: query.page_size };
  const { data } = await api.get<Paged<AdminUserRow>>('/admin/users', { params });
  // A server older than this page lacks the newer fields: show the table as it was, not a crash
  return {
    ...data,
    items: data.items.map((row) => ({
      ...row,
      teams: row.teams ?? [],
      ai_extra_tokens: row.ai_extra_tokens ?? 0,
      created_survey: row.created_survey ?? false,
      used_ai: row.used_ai ?? false,
      onboarding: row.onboarding ?? null,
    })),
  };
};

/** Downloads every person that matches the filters as an Excel file */
export const downloadAdminUsersXlsx = async (query: UserFilters): Promise<void> => {
  const { data } = await api.get<Blob>('/admin/users/export.xlsx', {
    params: filterParams(query),
    responseType: 'blob',
  });
  // The API may sit on another origin, where Content-Disposition is not readable: the name is made here
  const today = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const name = `svod-users-${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}.xlsx`;
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

export const getAdminUser = async (userId: string): Promise<AdminUserDetail> => {
  const { data } = await api.get<AdminUserDetail>(`/admin/users/${userId}`);
  return {
    ...data,
    user: { ...data.user, teams: data.user.teams ?? [], ai_extra_tokens: data.user.ai_extra_tokens ?? 0 },
    teams: data.teams ?? [],
  };
};

export const diagnosticSurveys = async (userId: string, q: string, signal: AbortSignal) => {
  const { data } = await api.get<DiagnosticSurvey[]>(`/admin/users/${userId}/diagnostics`, {
    params: { q }, signal,
  });
  return data;
};

export const diagnoseSurvey = async (userId: string, surveyId: string) => {
  const { data } = await api.post<DiagnosticReport>(`/admin/users/${userId}/diagnostics/${surveyId}`);
  return data;
};

export const listAdminUserSurveys = async (userId: string): Promise<AdminSurveyItem[]> => {
  const { data } = await api.get<AdminSurveyItem[]>(`/admin/users/${userId}/surveys`);
  return data;
};

export const listAdminSurveyResponses = async (
  surveyId: string,
  params: { limit: number; offset: number; flagged?: boolean },
): Promise<AdminResponsesPage> => {
  const { data } = await api.get<AdminResponsesPage>(`/admin/surveys/${surveyId}/responses`, { params });
  return data;
};

export const getAdminSurveyResponse = async (
  surveyId: string,
  responseId: string,
): Promise<SurveyResponseDetail> => {
  const { data } = await api.get<SurveyResponseDetail>(
    `/admin/surveys/${surveyId}/responses/${responseId}`,
  );
  return data;
};

export const patchAdminUser = async (
  userId: string,
  patch: AdminUserPatch,
): Promise<AdminUserDetail> => {
  const { data } = await api.patch<AdminUserDetail>(`/admin/users/${userId}`, patch);
  return data;
};

export const grantAdminPlan = async (
  userId: string,
  payload: AdminGrantPayload,
): Promise<AdminUserDetail> => {
  const { data } = await api.post<AdminUserDetail>(`/admin/users/${userId}/subscription`, payload);
  return data;
};

export const revokeAdminPlan = async (userId: string): Promise<AdminUserDetail> => {
  const { data } = await api.delete<AdminUserDetail>(`/admin/users/${userId}/subscription`);
  return data;
};

export const listPlanRequests = async (query: {
  request_id?: string;
  status?: PlanRequestStatus;
  page: number;
  page_size: number;
}): Promise<Paged<AdminPlanRequest>> => {
  const { data } = await api.get<Paged<AdminPlanRequest>>('/admin/plan-requests', {
    params: query,
  });
  return data;
};

export const approvePlanRequest = async (
  requestId: string,
  body: { days?: number; note?: string },
): Promise<AdminPlanRequest> => {
  const { data } = await api.post<AdminPlanRequest>(
    `/admin/plan-requests/${requestId}/approve`,
    body,
  );
  return data;
};

export const rejectPlanRequest = async (
  requestId: string,
  body: { reason?: string },
): Promise<AdminPlanRequest> => {
  const { data } = await api.post<AdminPlanRequest>(
    `/admin/plan-requests/${requestId}/reject`,
    body,
  );
  return data;
};

export const getAdminStats = async (): Promise<AdminStats> => {
  const { data } = await api.get<AdminStats>('/admin/stats');
  return data;
};

/** The server explains its refusals in Russian in `detail.message`; otherwise the fallback is shown */
export const adminErrorText = (err: unknown, fallback: string): string => {
  const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (detail && typeof detail === 'object') {
    const { message, code } = detail as { message?: unknown; code?: unknown };
    if (typeof message === 'string') return message;
    if (code === 'plan_request_processed') return 'Эта заявка уже обработана.';
    if (code === 'cannot_block_self') return 'Нельзя заблокировать себя.';
    if (code === 'cannot_demote_self') return 'Нельзя снять права администратора с себя.';
    if (code === 'last_admin') return 'Нельзя отключить последнего администратора.';
  }
  return fallback;
};

import type {Support, Projection, ViewSession, Telegram, Ticket, Payment, RefundBrief} from '@/types/support'

export const supportInfo=()=>api.get<Support>('/admin/support').then(r=>r.data)
export const adminList=<T,>(path:string,params:Record<string,unknown>,signal?:AbortSignal)=>api.get<Paged<T>&{totals?:import('@/types/support').Totals[]}>('/admin/'+path,{params,signal}).then(r=>r.data)
export const paymentDetail=(id:string)=>api.get<Payment>('/admin/payments/'+id).then(r=>r.data)
export const refundDetail=(id:string)=>api.get<Ticket>('/admin/refund-requests/'+id).then(r=>r.data)
export const adminAction=<T=RefundBrief,>(path:string,body:object)=>api.post<T>('/admin/'+path,body,{timeout:30000}).then(r=>r.data)
export const telegramState=()=>api.get<Telegram>('/admin/telegram').then(r=>r.data)
export const startView=(id:string,reason:string)=>adminAction<ViewSession>('users/'+id+'/support-sessions',{reason})
export const readView=(s:ViewSession,resource:string,params:object,signal:AbortSignal)=>api.get<Projection>('/admin/support-view/'+resource,{headers:{'X-Support-Session':s.session},params,signal,timeout:15000}).then(r=>r.data)
export const endView=(s:ViewSession,body:object)=>api.post('/admin/support-sessions/'+s.id+'/end',body,{headers:{'X-Support-Session':s.session},timeout:5000})
