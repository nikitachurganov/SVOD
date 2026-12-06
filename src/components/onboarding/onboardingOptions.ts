/**
 * Choices of the questionnaire shown after sign-up; the values are the ones the server accepts
 * (backend/app/schemas/onboarding.py). The same labels are in backend/app/constants/onboarding_labels.py.
 */

export interface ChoiceOption {
  value: string;
  label: string;
}

export const OTHER_VALUE = 'other';

export const OCCUPATION_OPTIONS: ChoiceOption[] = [
  { value: 'marketing', label: 'Занимаюсь маркетингом, рекламой или PR' },
  { value: 'business', label: 'Веду свой бизнес' },
  { value: 'product', label: 'Управляю продуктом или проектами' },
  { value: 'research', label: 'Занимаюсь исследованиями или аналитикой' },
  { value: 'hr', label: 'Работаю в HR или внутренних коммуникациях' },
  { value: 'sales', label: 'Работаю с клиентами или в продажах' },
  { value: 'teacher', label: 'Преподаю' },
  { value: 'student', label: 'Учусь' },
  { value: 'personal', label: 'Использую для личных задач' },
  { value: OTHER_VALUE, label: 'Другое' },
];

export const PURPOSE_OPTIONS: ChoiceOption[] = [
  { value: 'audience', label: 'Изучить целевую аудиторию или спрос' },
  { value: 'idea', label: 'Проверить идею продукта или услуги' },
  { value: 'feedback', label: 'Собрать отзывы клиентов' },
  { value: 'employees', label: 'Опросить сотрудников' },
  { value: 'study', label: 'Провести исследование для учёбы или науки' },
  { value: 'registration', label: 'Собрать заявки или зарегистрировать участников' },
  { value: 'voting', label: 'Устроить голосование или договориться о чём-то в группе' },
  { value: 'explore', label: 'Пока хочу посмотреть, как работает СВОД' },
  { value: OTHER_VALUE, label: 'Другое' },
];

export const SOURCE_OPTIONS: ChoiceOption[] = [
  { value: 'search', label: 'В поисковой выдаче браузера' },
  { value: 'threads', label: 'В Threads' },
  { value: 'instagram', label: 'В Instagram' },
  { value: 'recommendation', label: 'По рекомендации' },
  { value: 'respondent', label: 'Проходил(а) опрос, созданный в СВОД' },
  { value: 'article', label: 'В статье, подборке или обзоре' },
  { value: OTHER_VALUE, label: 'Другое' },
];

/** Answers to the first version of the questionnaire, still stored for older accounts */
const LEGACY_OCCUPATION: Record<string, string> = {
  researcher: 'Исследователь, учёный',
  marketer: 'Маркетолог, аналитик',
};

const LEGACY_PURPOSE: Record<string, string> = {
  science: 'Научное исследование',
  marketing: 'Маркетинг и исследование рынка',
  hr: 'Опросы сотрудников (HR)',
  customer_service: 'Обратная связь от клиентов',
  events: 'Мероприятия и регистрации',
};

const LEGACY_SOURCE: Record<string, string> = {
  social: 'Соцсети',
  telegram: 'Telegram',
  blog: 'Статья или блог',
  university: 'Университет, преподаватель',
  ads: 'Реклама',
};

const labelsOf = (options: ChoiceOption[], legacy: Record<string, string>): Record<string, string> => ({
  ...legacy,
  ...Object.fromEntries(options.map((option) => [option.value, option.label])),
});

export const OCCUPATION_LABELS = labelsOf(OCCUPATION_OPTIONS, LEGACY_OCCUPATION);
export const PURPOSE_LABELS = labelsOf(PURPOSE_OPTIONS, LEGACY_PURPOSE);
export const SOURCE_LABELS = labelsOf(SOURCE_OPTIONS, LEGACY_SOURCE);

/** «Другое: свой текст», the label of the code, or the code itself when it is unknown */
export const answerText = (
  labels: Record<string, string>,
  code: string | null | undefined,
  other?: string | null,
): string => {
  if (!code) return '';
  const label = labels[code] ?? code;
  return other ? `${label}: ${other}` : label;
};
