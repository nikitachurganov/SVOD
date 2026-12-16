export const reasons: Record<string, string> = {
  mistake: 'Ошибочная оплата',
  duplicate: 'Двойное списание',
  missing: 'Не получил покупку',
  cancel: 'Отказываюсь от услуги',
  other: 'Другое',
};
export const states: Record<string, string> = {
  new: 'Новая',
  working: 'В работе',
  waiting_customer: 'Ждём клиента',
  approved: 'Одобрена',
  pending: 'Ждём подтверждения',
  review: 'Нужна проверка',
  completed: 'Завершена',
  rejected: 'Отказано',
};
export const paymentStates: Record<string, string> = {
  new: 'Создан',
  pending: 'Ожидает оплаты',
  succeeded: 'Оплачен',
  canceled: 'Отменён',
  failed: 'Ошибка',
  mismatch: 'Расхождение',
};
const terms: Record<string, string> = {
  month: 'месяц',
  year: 'год',
  one_off: 'разовая покупка',
  seats_add: 'дополнительные места',
  addon: 'Токены+',
};
const plans: Record<string, string> = {
  plus: 'Plus',
  pro: 'Pro',
  team_pack: 'Пакет Токенов+',
  addon: 'Пакет',
  researcher: 'Исследователь',
  pack: 'Тест',
};
export const product = (p: { plan_code: string; term: string }) =>
  [plans[p.plan_code] ?? p.plan_code, terms[p.term] ?? p.term].join(' · ');
export const rub = (n: number, currency = 'RUB') =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency, minimumFractionDigits: 2 }).format(n / 100);
export const stamp = (s?: string | null) =>
  s
    ? new Date(s).toLocaleString('ru-RU', { timeZone: 'Europe/Moscow', dateStyle: 'short', timeStyle: 'short' }) +
      ' мск'
    : '—';
export const options = (values: Record<string, string>) =>
  Object.entries(values).map(([value, label]) => ({ value, label }));
