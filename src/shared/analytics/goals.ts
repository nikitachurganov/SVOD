/**
 * События для Яндекс Метрики: что считается целью и какие параметры к ней прилагаются.
 *
 * В параметрах только служебное — источник («demo», «template»), тариф, сумма, id опроса или платежа.
 * Названия опросов и вопросы, ответы респондентов, имена и почта в Метрику не передаются.
 */

import { attributionGoalParams } from './attribution';
import { GOALS, getTrackedUserId, reachGoal, trackOnce } from './metrika';

export type SurveyResultsFailure = {
  reason: 'http' | 'network' | 'timeout' | 'empty' | 'client';
  http_status: number;
  retry: boolean;
};

export const trackSurveyResultsError = (params: SurveyResultsFailure & {
  tab: 'overview' | 'analytics';
  archived: boolean;
}): void => {
  console.warn(GOALS.surveyResultsError, params);
  reachGoal(GOALS.surveyResultsError, params);
};

/** Опросы, созданные до этой даты, первым ответом не считаются: иначе при выкладке сработает по всем старым опросам */
const FIRST_RESPONSE_SINCE = Date.parse('2026-12-02T00:00:00+03:00');

/**
 * Собственный опрос человека: с нуля, из шаблона, из чата с ИИ или перенесённый с лендинга.
 * Примерный опрос «Добро пожаловать», который сервис кладёт в новую организацию сам, сюда не попадает:
 * он создаётся на сервере, а не через эти вызовы. Один опрос — одно событие, даже если страницу обновили.
 */
export const trackSurveyCreated = (surveyId: string, source: 'scratch' | 'template' | 'landing_demo'): void => {
  trackOnce(surveyId, GOALS.surveyCreated, { source });
};

/** Первая публикация опроса (переход в «Открыт»); повторное открытие после закрытия новым событием не считается */
export const trackSurveyPublished = (surveyId: string): void => {
  trackOnce(surveyId, GOALS.surveyPublished);
};

interface SurveyForFirstResponse {
  id: string;
  created_at: string;
  author: { id: string } | null;
  /** Ответы настоящих респондентов: без тестовых, которые автор создаёт кнопкой «Заполнить примерами» */
  real_responses_count?: number;
}

/**
 * Автор открыл списки или страницу опроса, и в нём уже есть настоящий ответ. Метрика видит только браузер
 * автора, поэтому событие уходит при его следующем визите, а не в момент ответа.
 */
export const trackFirstResponses = (surveys: readonly SurveyForFirstResponse[]): void => {
  const me = getTrackedUserId();
  if (!me) return;
  for (const survey of surveys) {
    if ((survey.real_responses_count ?? 0) < 1) continue;
    if (survey.author?.id !== me) continue;
    if (Date.parse(survey.created_at) < FIRST_RESPONSE_SINCE) continue;
    trackOnce(survey.id, GOALS.firstResponse);
  }
};

/** Платёж создан и человек отправляется на страницу оплаты. Одна попытка оплаты — одно событие */
export const trackBeginCheckout = (paymentId: string, params: { plan: string; seats?: number }): void => {
  trackOnce(paymentId, GOALS.beginCheckout, {
    plan: params.plan,
    ...(params.seats && params.seats > 1 ? { seats: params.seats } : {}),
  });
};

interface PaidPayment {
  id: string;
  plan_code: string;
  amount_kopecks: number;
  is_test: boolean;
}

/**
 * Платёж подтверждён провайдером (статус succeeded). Сумма и валюта идут в `order_price` и `currency`:
 * так Метрика считает по цели доход. Тестовые платежи ЮKassa не считаются. Один платёж — одно событие.
 */
export const trackPurchase = (payment: PaidPayment): void => {
  if (payment.is_test || payment.amount_kopecks <= 0) return;
  trackOnce(payment.id, GOALS.purchase, {
    order_price: Math.round(payment.amount_kopecks) / 100,
    currency: 'RUB',
    plan: payment.plan_code,
    ...attributionGoalParams(),
  });
};
