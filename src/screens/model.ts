import axios from 'axios';

export type Device = 'desktop' | 'mobile';
export type Question = {
  id: string;
  type: 'shortText' | 'longText' | 'radio' | 'checkbox' | 'yesNo' | 'rating';
  label: string;
  required: boolean;
  options: { id: string; label: string }[];
  metric?: '' | 'accuracy' | 'recall' | 'emotion' | 'intensity' | 'match';
  criteria?: string;
};
export type Questions = { type: 'questions'; id: string; fields: Question[] };
export type Material = {
  type: 'material';
  fields?: Question[];
  beforeFields?: Question[];
  id: string;
  instruction: string;
  assets: Partial<Record<Device, string>>;
  end: { mode: 'first_click' | 'timer' | 'manual'; allowNotFound: boolean; timeoutMs: number | null };
  maps: { clicks: boolean; scroll: boolean };
};
export type Step = Material | Questions;
export type Draft = {
  name: string;
  welcomeTitle?: string | null;
  welcome: string;
  devices: Device[];
  scale: boolean;
  steps: Step[];
};
export type Asset = { url: string; width: number; height: number };
export type Study = {
  id: string;
  organization: string;
  token: string;
  status: 'open' | 'closed' | 'draft';
  draft: Draft;
  revision: number;
  project: string;
  assets: Record<string, Asset>;
  versions: { number: number; published_at: string }[];
  stoppedAt: string | null;
};
export const devices: Device[] = ['desktop', 'mobile'];
export const names = { desktop: 'Компьютер', mobile: 'Смартфон' };
export const modes = { first_click: 'По клику', timer: 'По таймеру', manual: 'В своём темпе' };
export const fieldTypes = {
  longText: 'Развёрнутый ответ',
  shortText: 'Короткий ответ',
  radio: 'Один вариант',
  checkbox: 'Несколько вариантов',
  yesNo: 'Да или нет',
  rating: 'Оценка от 1 до 5',
};
export const templates = [
  ['blank', 'С нуля', 'Настройте свою последовательность показов и вопросов.'],
  ['five', 'Пять секунд', 'Узнайте, что запомнилось с первого взгляда.'],
  ['click', 'Первый клик', 'Проверьте, где участник ищет нужное действие.'],
  ['offer', 'Понимание предложения', 'Сравните объяснения участников со своими критериями.'],
  ['emotion', 'Эмоциональное восприятие', 'Соберите эмоции, оценки и пояснения.'],
  ['ad', 'Реклама и лендинг', 'Сравните ожидания после рекламы с впечатлением от страницы.'],
  ['free', 'Свободное изучение', 'Узнайте, как далеко листают страницу и что остаётся непонятным.'],
];

export function question(
  label = '',
  type: Question['type'] = 'longText',
  options: string[] = [],
  metric: Question['metric'] = '',
): Question {
  return {
    id: crypto.randomUUID(),
    label,
    type,
    required: false,
    options: options.map((label) => ({ id: crypto.randomUUID(), label })),
    metric,
    criteria: '',
  };
}
export function material(instruction = '', mode: Material['end']['mode'] = 'manual'): Material {
  return {
    type: 'material',
    id: crypto.randomUUID(),
    instruction,
    assets: {},
    end: { mode, allowNotFound: mode === 'first_click', timeoutMs: mode === 'timer' ? 5000 : null },
    maps: { clicks: true, scroll: true },
  };
}
export function questions(...fields: Question[]): Questions {
  return { type: 'questions', id: crypto.randomUUID(), fields };
}

export function template(key: string): Draft {
  const section = templates.find(([id]) => id === key) ?? templates[0];
  const steps: Record<string, Step[]> = {
    blank: [material()],
    five: [
      material('Посмотрите на изображение. Через пять секунд оно исчезнет.', 'timer'),
      questions(question('Что вы запомнили?', 'longText', [], 'recall')),
    ],
    click: [
      material('Где вы начнёте бесплатный пробный период?', 'first_click'),
      questions(question('Почему вы сделали такой выбор?')),
    ],
    offer: [
      material('Изучите предложение в своём темпе.'),
      questions(question('Что здесь предлагают, кому и на каких условиях?', 'longText', [], 'accuracy')),
    ],
    emotion: [
      material('Посмотрите на изображение и отметьте своё первое впечатление.'),
      questions(
        question(
          'Что вы почувствовали?',
          'radio',
          ['Интерес', 'Радость', 'Удивление', 'Недоверие', 'Раздражение', 'Нейтральное отношение'],
          'emotion',
        ),
        question('Насколько сильной была реакция?', 'rating', [], 'intensity'),
        question('Что вызвало такую реакцию?'),
      ),
    ],
    ad: [
      material('Посмотрите на рекламу.'),
      questions(question('Что вы ожидаете увидеть на странице?')),
      material('Изучите страницу.'),
      questions(
        question('Оправдались ли ожидания?', 'radio', ['Полностью', 'Частично', 'Нет'], 'match'),
        question('Что совпало, а что отличалось?'),
      ),
    ],
    free: [
      material('Изучите страницу и завершите просмотр, когда будете готовы.'),
      questions(question('Что осталось непонятным?')),
    ],
  };
  return {
    name: key === 'blank' ? 'Новое исследование' : section[1],
    welcomeTitle: 'Добро пожаловать!',
    welcome:
      'Посмотрите на макет и поделитесь впечатлениями. Мы сохраним ваши действия на изображении, время просмотра и ответы.',
    devices: [...devices],
    scale: false,
    steps: steps[section[0]],
  };
}

export const resolveAsset = (s: Material, device: Device, scale: boolean) =>
  s.assets[device] ?? (scale ? Object.values(s.assets)[0] : undefined);

export function participantSteps(draft: Draft): Step[] {
  return draft.steps.flatMap((step) => {
    if (step.type !== 'material' || !step.beforeFields?.length) return [step];
    return [{ id: step.beforeFields[0].id, type: 'questions', fields: step.beforeFields }, step];
  });
}

export function issues(d: Draft) {
  const problems: string[] = [];
  if (!d.name.trim()) problems.push('Укажите название.');
  if (!d.steps.some((s) => s.type === 'material')) problems.push('Добавьте изображение.');
  if (!d.devices.length) problems.push('Выберите устройство.');
  d.steps.forEach((s, i) => {
    const prefix = 'Шаг ' + (i + 1) + '. ';
    if (s.type === 'questions' && !s.fields.length) problems.push(prefix + 'Добавьте вопрос.');
    const fields = s.type === 'material' ? [...(s.beforeFields ?? []), ...(s.fields ?? [])] : s.fields;
    for (const f of fields) {
      if (!f.label.trim()) problems.push(prefix + 'Введите вопрос.');
      if (
        ['radio', 'checkbox'].includes(f.type) &&
        (f.options.length < 2 || f.options.some((o) => !o.label.trim()))
      )
        problems.push(prefix + 'Нужны хотя бы два заполненных варианта.');
      if (f.metric && ['accuracy', 'recall'].includes(f.metric) && !f.criteria?.trim())
        problems.push(prefix + 'Добавьте критерии оценки.');
    }
    if (s.type === 'material') {
      d.devices.forEach((device) => {
        if (!resolveAsset(s, device, d.scale))
          problems.push(prefix + 'Не загружена версия «' + names[device] + '».');
      });
      if ((s.end.mode === 'timer' || s.end.timeoutMs !== null) && !(Number(s.end.timeoutMs) >= 1000))
        problems.push(prefix + 'Таймер должен быть не меньше секунды.');
    }
  });
  return problems;
}

export const publicApi = axios.create({ baseURL: import.meta.env.VITE_API_URL, timeout: 18000 });
const errors: Record<string, string> = {
  event_conflict: 'Ответ уже изменился. Обновите шаг, чтобы продолжить.',
  out_of_order: 'Шаг изменился в другой вкладке. Загрузите его ещё раз.',
  analysis_unavailable: 'Не удалось повторить предыдущий запрос. Проверьте результаты перед новым запуском.',
  invalid_answer: 'Проверьте ответы и повторите отправку.',
  unsupported_device: 'Для этого теста нужно другое устройство. Откройте ссылку на нём.',
  collection_closed: 'Исследователь остановил сбор ответов.',
  run_expired: 'Время прохождения истекло. Полученные данные сохранены.',
  study_not_found: 'Тест не найден.',
  version_changed: 'Исследование обновилось. Обновите страницу перед началом.',
  revision_conflict: 'Черновик изменился в другой вкладке. Скопируйте свои правки и обновите страницу.',
  invalid_image: 'Выберите корректный файл PNG, JPG или WebP.',
  static_images_only: 'Загрузите изображение без анимации.',
  image_size: 'Размер файла превышает 20 МиБ.',
  image_dimensions: 'Слишком большое разрешение. Уменьшите изображение.',
  evaluation_conflict: 'Оценка уже изменилась. Обновите отчёт.',
  selection_changed: 'Выборка изменилась. Обновите расчёт.',
  storage_unavailable: 'Хранилище недоступно. Попробуйте загрузить файл позже.',
  invalid_ai_result: 'Не удалось получить проверяемый ответ ИИ. Повторите позже.',
  analysis_pending: 'Обработка уже запущена.',
};
export function message(e: unknown): string {
  if (!axios.isAxiosError(e)) return 'Не удалось выполнить действие. Повторите попытку.';
  const detail = e.response?.data?.detail;
  if (!e.response) return 'Нет ответа от сервера. Проверьте соединение и повторите попытку.';
  if (typeof detail?.message === 'string') return detail.message;
  const code = detail?.code ?? detail;
  if (typeof code === 'string' && Object.hasOwn(errors, code)) return errors[code];
  if (e.response.status === 404 && e.config?.url === '/screens' && detail === 'Not Found') {
    return 'На сервере нет модуля «Экраны». Обновите API СВОДа и примените миграции базы данных.';
  }
  switch (e.response.status) {
    case 401:
      return 'Сеанс завершён. Войдите в СВОД повторно.';
    case 403:
      return 'Недостаточно прав.';
    case 404:
      return 'Не удалось найти тест или проект. Вернитесь в «Тесты» и проверьте выбранную команду.';
    case 422:
      return 'Не удалось проверить данные. Проверьте настройки теста и повторите попытку.';
    case 429:
      return 'Слишком много запросов. Повторите через минуту.';
    default:
      return `Сервер вернул ошибку ${e.response.status}. Повторите попытку позже.`;
  }
}
