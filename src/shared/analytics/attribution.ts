/**
 * Источник привлечения: UTM-метки и yclid Яндекс Директа.
 *
 * Лендинг (svodservice.ru) и сервис (surveys.svodservice.ru) — разные поддомены, поэтому метки хранятся
 * в cookie на корневом домене `.svodservice.ru` и дублируются в localStorage. Ссылки лендинга в сервис
 * ещё и несут метки в адресе. Этот же модуль есть в репозитории лендинга (`Landing/src/lib/attribution.ts`):
 * правила записи и чтения должны совпадать.
 */

const FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'yclid'] as const;
export type AttributionField = (typeof FIELDS)[number];
export type Attribution = Partial<Record<AttributionField, string>>;

const KEY = 'svod_attr';
const TTL_DAYS = 30;
// Значения приходят из адреса и попадают в cookie: ограничиваем длину и набор символов
const MAX_VALUE_LENGTH = 200;
const SAFE_VALUE = /^[\w.\-~%+:/@ ]+$/u;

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

const readCookie = (): string | null => {
  const match = document.cookie.split('; ').find((part) => part.startsWith(`${KEY}=`));
  return match ? decodeURIComponent(match.slice(KEY.length + 1)) : null;
};

const write = (attribution: Attribution): void => {
  const query = toQuery(attribution);
  if (!query) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ query, savedAt: Date.now() }));
  } catch {
    // Приватный режим: остаётся cookie
  }
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${KEY}=${encodeURIComponent(query)}; Max-Age=${TTL_DAYS * 86400}; Path=/; SameSite=Lax${cookieDomain()}${secure}`;
};

/** Что сохранено ранее: сначала localStorage, затем cookie (его мог поставить лендинг) */
export const readAttribution = (): Attribution => {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const { query, savedAt } = JSON.parse(raw) as { query?: string; savedAt?: number };
      if (query && savedAt && Date.now() - savedAt < TTL_DAYS * 86400_000) {
        return fromParams(new URLSearchParams(query));
      }
    }
  } catch {
    // Повреждённая запись: смотрим cookie
  }
  const cookie = readCookie();
  return cookie ? fromParams(new URLSearchParams(cookie)) : {};
};

/**
 * Вызывается один раз при загрузке страницы, до любых переходов внутри приложения: после них метки
 * в адресе уже потеряны. Метки из адреса — это свежий клик по рекламе, они заменяют сохранённые.
 */
export const captureAttribution = (): Attribution => {
  if (typeof window === 'undefined') return {};
  const incoming = fromParams(new URLSearchParams(window.location.search));
  if (Object.keys(incoming).length === 0) return readAttribution();
  write(incoming);
  return incoming;
};

/** Источник для параметров цели: только utm_source, utm_medium и utm_campaign, без идентификатора клика */
export const attributionGoalParams = (): Record<string, string> => {
  const { utm_source, utm_medium, utm_campaign } = readAttribution();
  return {
    ...(utm_source ? { utm_source } : {}),
    ...(utm_medium ? { utm_medium } : {}),
    ...(utm_campaign ? { utm_campaign } : {}),
  };
};
