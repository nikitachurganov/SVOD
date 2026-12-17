/**
 * Яндекс Метрика сервиса опросов (surveys.svodservice.ru).
 *
 * Счётчик тот же, что на лендинге (`VITE_YM_ID`): без него вся аналитика выключена. Тег стартует с
 * `defer`, а хиты отправляет `trackPageview` — так адрес страницы можно очистить от того, что не должно
 * попасть в Метрику: токены в ссылках из писем и демо-черновиках, uuid опросов, всё после `#`
 * (в нём приходит токен входа через Яндекс ID), параметры вроде `?payment=`.
 *
 * Вебвизор, карта кликов и отслеживание ссылок выключены: на страницах сервиса — содержимое анкет,
 * ответы и данные людей. Страницы респондентов (`/survey/:token`, предпросмотр) Метрика не видит вовсе.
 */

type YmFn = ((id: number, method: string, ...args: unknown[]) => void) & {
  a?: unknown[][];
  l?: number;
};

declare global {
  interface Window {
    ym?: YmFn;
  }
}

const YM_ID = Number(import.meta.env.VITE_YM_ID);

export const isMetrikaEnabled = Number.isInteger(YM_ID) && YM_ID > 0;

export type GoalParams = Record<string, string | number | boolean>;

/** Идентификаторы целей: те же имена нужно создать в Метрике (тип «JavaScript-событие») */
export const GOALS = {
  register: 'ym-register',
  surveyCreated: 'survey_created',
  surveyPublished: 'survey_published',
  firstResponse: 'first_response',
  surveyResultsError: 'survey_results_error',
  beginCheckout: 'ym-begin-checkout',
  purchase: 'ym-purchase',
} as const;

// ─── Кто смотрит ─────────────────────────────────────────────────────────────

let trackedUserId: string | null = null;
let muted = false;

/** Администраторы тестируют сервис: их цели не должны попадать в конверсии рекламы */
export const setTrackedUser = (user: { id: string; role?: string } | null): void => {
  trackedUserId = user?.id ?? null;
  muted = user?.role === 'admin';
};

export const getTrackedUserId = (): string | null => trackedUserId;

// ─── Тег ─────────────────────────────────────────────────────────────────────

let started = false;

const ensureStarted = (): boolean => {
  if (!isMetrikaEnabled || typeof window === 'undefined' || window.location.pathname === '/support-view') return false;
  if (started) return true;
  // Пока на странице токен входа (#access_token=...), тег не стартует: страница сама уберёт его из адреса
  if (/access_token=/.test(window.location.hash)) return false;
  started = true;

  const ym: YmFn = (...args) => {
    (ym.a = ym.a ?? []).push(args);
  };
  ym.l = Date.now();
  window.ym = ym;

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://mc.yandex.ru/metrika/tag.js?id=${YM_ID}`;
  document.head.appendChild(script);

  ym(YM_ID, 'init', {
    defer: true,
    accurateTrackBounce: true,
    clickmap: false,
    trackLinks: false,
    webvisor: false,
  });
  return true;
};

// ─── Просмотры страниц ───────────────────────────────────────────────────────

// Страницы людей, которые отвечают на опрос: они не клиенты и их данных в Метрике быть не должно
const EXCLUDED_PATHS = /^\/(survey\/|surveys\/[^/]+\/preview|mcp\/connect$)/;
// Адреса, где в пути лежит токен-ссылка из письма или с лендинга
const TOKEN_PATHS = /^\/(verify-email|reset-password|activate|join|demo|surveys\/from-demo)\/[^/]+/;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
// Из параметров адреса остаются только метки рекламы и режим страницы входа
const KEPT_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'yclid', 'mode'];

// Свои сайты и страницы оплаты/входа: переход с них не должен начинать новый визит с «источником»
const OWN_HOST = /(^|\.)svodservice\.ru$/;
const BOUNCE_HOST = /(^|\.)(yookassa\.ru|yoomoney\.ru|(passport|oauth)\.yandex\.[a-z.]+)$/;

export const sanitizePath = (pathname: string): string =>
  pathname.replace(TOKEN_PATHS, '/$1/:token').replace(UUID, ':id');

const entryReferrer = (): string | undefined => {
  if (!document.referrer) return undefined;
  try {
    const host = new URL(document.referrer).hostname;
    // Лендинг, оплата и вход — часть того же визита: подставляем свой адрес, чтобы Метрика не считала их источником
    if (OWN_HOST.test(host) || BOUNCE_HOST.test(host)) return `${window.location.origin}/`;
  } catch {
    return undefined;
  }
  return document.referrer;
};

let lastUrl: string | null = null;

export const trackPageview = (location: { pathname: string; search: string }): void => {
  if (!isMetrikaEnabled || typeof window === 'undefined') return;
  if (EXCLUDED_PATHS.test(location.pathname)) return;
  if (!ensureStarted()) return;

  const params = new URLSearchParams(location.search);
  const kept = new URLSearchParams();
  for (const name of KEPT_PARAMS) {
    const value = params.get(name);
    if (value) kept.set(name, value);
  }
  const path = sanitizePath(location.pathname);
  const query = kept.toString();
  const url = `${window.location.origin}${path}${query ? `?${query}` : ''}`;
  // Роутер сообщает и о смене состояния без смены адреса: это не новый просмотр
  if (url === lastUrl) return;

  // Заголовок страницы может содержать название опроса: в Метрику уходит только путь
  window.ym?.(YM_ID, 'hit', url, { title: path, referer: lastUrl ?? entryReferrer() });
  lastUrl = url;
};

// ─── Цели ────────────────────────────────────────────────────────────────────

export const reachGoal = (goal: string, params?: GoalParams): boolean => {
  if (muted || !ensureStarted()) return false;
  window.ym?.(YM_ID, 'reachGoal', goal, params);
  return true;
};

const firedInThisPage = new Set<string>();

/**
 * Цель, которая за всё время может сработать для `key` один раз: повторный вход на страницу, обновление
 * или второй вызов ничего не отправят. Отметка живёт в localStorage; если он недоступен — до закрытия вкладки.
 */
export const trackOnce = (key: string, goal: string, params?: GoalParams): boolean => {
  if (muted || !ensureStarted()) return false;
  const storageKey = `svod_ym_once:${goal}:${key}`;
  if (firedInThisPage.has(storageKey)) return false;
  try {
    if (localStorage.getItem(storageKey)) return false;
    localStorage.setItem(storageKey, new Date().toISOString());
  } catch {
    // Хранилище закрыто: защита только в пределах страницы
  }
  firedInThisPage.add(storageKey);
  return reachGoal(goal, params);
};

// ─── Регистрация ─────────────────────────────────────────────────────────────

// Регистрация через Яндекс ID уводит со страницы и возвращает на неё: отметка живёт в sessionStorage,
// то есть в той же вкладке. Протухает за 10 минут, чтобы чужой вход не засчитался как регистрация.
const PENDING_KEY = 'svod_ym_pending_register';
const PENDING_TTL_MS = 10 * 60 * 1000;
let pendingInMemory: number | null = null;

/** Человек только что создал аккаунт; цель уйдёт, когда загрузится его профиль и станет известен id */
export const markRegistrationPending = (): void => {
  pendingInMemory = Date.now();
  try {
    sessionStorage.setItem(PENDING_KEY, String(pendingInMemory));
  } catch {
    // Остаётся память страницы
  }
};

const takePending = (): boolean => {
  let at = pendingInMemory;
  pendingInMemory = null;
  try {
    const stored = Number(sessionStorage.getItem(PENDING_KEY));
    sessionStorage.removeItem(PENDING_KEY);
    if (stored) at = Math.max(at ?? 0, stored);
  } catch {
    // ignored
  }
  return at !== null && Date.now() - at < PENDING_TTL_MS;
};

/** Профиль не загрузился (токен отвергнут): отметка не должна дожить до чужого входа в этой вкладке */
export const clearRegistrationPending = (): void => {
  takePending();
};

/** Вызывается на каждой загрузке профиля: цель уходит, только если регистрация была отмечена, и не больше раза на аккаунт */
export const flushRegistration = (userId: string, params: GoalParams): void => {
  if (!takePending()) return;
  trackOnce(userId, GOALS.register, params);
};
