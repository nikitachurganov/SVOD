// Общая логика Landing и SVOD. Сохранённая кампания и текущий визит имеют разные сроки.
const FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'yclid'] as const;
export type AttributionField = (typeof FIELDS)[number];
export type Attribution = Partial<Record<AttributionField, string>>;

const KEY = 'svod_attr';
const TTL_DAYS = 30;
// Значения приходят из адреса и попадают в cookie: ограничиваем длину и набор символов
const MAX_VALUE_LENGTH = 200;
const SAFE_VALUE = /^[\p{L}\p{N}_.\-~%+:/@ ]+$/u;

const clean = (value: string | null): string | undefined => {
  const v = value?.trim();
  return v && v.length <= MAX_VALUE_LENGTH && SAFE_VALUE.test(v) ? v : undefined;
};

const fromParams = (params: URLSearchParams): Attribution => {
  const found: Attribution = {};
  for (const field of FIELDS) {
    const value = clean(params.get(field));
    if (value) found[field] = value;
  }
  return found;
};

const toQuery = (attribution: Attribution): string => {
  const params = new URLSearchParams();
  for (const field of FIELDS) {
    const value = attribution[field];
    if (value) params.set(field, value);
  }
  return params.toString();
};

const cookieDomain = (): string => {
  const host = window.location.hostname;
  return host === 'svodservice.ru' || host.endsWith('.svodservice.ru') ? '; Domain=.svodservice.ru' : '';
};

const VISIT = 'svod_visit';
const VISIT_MS = 30 * 60_000;
const SEARCH = 'svod_search';
const OWN = /(^|\.)svodservice\.ru$/;
const RETURN_HOST = /(^|\.)(yookassa\.ru|yoomoney\.ru|(passport|oauth)\.yandex\.[a-z.]+)$/;
let current: Attribution = {};

function rememberCampaign(tags: Attribution) {
  const query = toQuery(tags);
  try {
    localStorage.setItem(KEY, JSON.stringify({ query, savedAt: Date.now() }));
  } catch { /* Хранилище недоступно. */ }
  try {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${KEY}=${encodeURIComponent(query)}; Max-Age=${TTL_DAYS * 86400}; Path=/; SameSite=Lax${cookieDomain()}${secure}`;
  } catch { /* Ссылки продолжают работать без cookie. */ }
}

function previousVisit(): Attribution {
  try {
    const raw = sessionStorage.getItem(VISIT);
    if (raw) {
      const { query, at } = JSON.parse(raw);
      if (typeof query === 'string' && Date.now() - at < VISIT_MS) return fromParams(new URLSearchParams(query));
    }
  } catch { /* Новый визит. */ }
  return {};
}

function visitSource(params: URLSearchParams): Attribution {
  const tags = fromParams(params);
  if (Object.keys(tags).length) {
    rememberCampaign(tags);
    return tags;
  }
  let host = '';
  try { host = new URL(document.referrer).hostname; } catch { /* Прямой вход. */ }
  const callback = window.location.pathname === '/auth/oauth' || params.has('oauth_error') || params.has('payment');
  if (RETURN_HOST.test(host) || (!host && callback)) return previousVisit();

  // Источник поиска передаём между доменами без искусственных рекламных UTM.
  const source = params.get(SEARCH);
  if (source === 'google' || source === 'yandex') return { utm_source: source, utm_medium: 'organic' };
  if (/^(?:(?:www|m)\.)?google\.(com|ru|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host)) {
    return { utm_source: 'google', utm_medium: 'organic' };
  }
  if (/^(?:(?:www|m)\.)?(yandex\.(ru|com|kz|by|uz|com\.tr)|ya\.ru|xn--d1acpjx3f\.xn--p1ai)$/.test(host)) {
    return { utm_source: 'yandex', utm_medium: 'organic' };
  }
  // Непомеченный переход из лендинга не должен подхватить предыдущий визит сервиса.
  if (host === window.location.hostname || (OWN.test(host) && window.location.hostname === 'svodservice.ru')) {
    return previousVisit();
  }
  const navigation = window.performance?.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined;
  return !host && navigation?.type === 'reload' ? previousVisit() : {};
}

export const captureAttribution = (): Attribution => {
  if (typeof window === 'undefined') return {};
  current = visitSource(new URLSearchParams(window.location.search));
  try {
    sessionStorage.setItem(VISIT, JSON.stringify({ query: toQuery(current), at: Date.now() }));
  } catch { /* Текущая страница использует память. */ }
  return current;
};

export const readAttribution = (): Attribution => current;

// История кампаний нужна только для отдельного среза. Не подставляем её в URL и текущие UTM.
function lastTaggedParams(): Record<string, string> {
  let query: string | undefined;
  try {
    const cookie = document.cookie.split('; ').find(part => part.startsWith(`${KEY}=`));
    if (cookie) query = decodeURIComponent(cookie.slice(KEY.length + 1));
  } catch { /* Используем локальную копию. */ }
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (saved && Date.now() - saved.savedAt >= TTL_DAYS * 86400_000) localStorage.removeItem(KEY);
    else if (!query && saved?.savedAt && typeof saved.query === 'string') query = saved.query;
  } catch { /* Повреждённая или недоступная локальная копия. */ }
  const { utm_source, utm_medium, utm_campaign } = fromParams(new URLSearchParams(query));
  return {
    ...(utm_source ? { last_tagged_source: utm_source } : {}),
    ...(utm_medium ? { last_tagged_medium: utm_medium } : {}),
    ...(utm_campaign ? { last_tagged_campaign: utm_campaign } : {}),
  };
}

/** Текущий визит и последняя размеченная кампания, без идентификатора клика. */
export const attributionGoalParams = (): Record<string, string> => {
  const { utm_source, utm_medium, utm_campaign } = readAttribution();
  return {
    ...lastTaggedParams(),
    ...(utm_source ? { utm_source } : {}),
    ...(utm_medium ? { utm_medium } : {}),
    ...(utm_campaign ? { utm_campaign } : {}),
  };
};

// Привязываем к регистрации только источник и канал. Повторный визит может быть уже прямым.
const SIGNUP = 'svod_signup_source';
export function rememberSignupSource(userId: string): void {
  const { utm_source, utm_medium } = readAttribution();
  try {
    localStorage.setItem(SIGNUP, JSON.stringify({ userId, at: Date.now(), utm_source, utm_medium }));
  } catch { /* Регистрация не зависит от хранилища. */ }
}

export function signupGoalParams(userId: string | null): Record<string, string> {
  if (!userId) return {};
  try {
    const raw = localStorage.getItem(SIGNUP);
    if (!raw) return {};
    const saved = JSON.parse(raw);
    if (Date.now() - saved.at >= 7 * 86400_000) {
      localStorage.removeItem(SIGNUP);
      return {};
    }
    if (saved.userId !== userId) return {};
    const source = clean(saved.utm_source);
    const medium = clean(saved.utm_medium);
    return {
      ...(source ? { signup_source: source } : {}),
      ...(medium ? { signup_medium: medium } : {}),
    };
  } catch { return {}; }
}
