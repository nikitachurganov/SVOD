export type FormFieldType =
  | 'shortText'
  | 'longText'
  | 'radio'
  | 'checkbox'
  | 'dropdown'
  | 'yesNo'
  | 'number'
  | 'fullName'
  | 'phone'
  | 'email'
  | 'dateTime'
  | 'date'
  | 'time'
  | 'group'
  | 'file_vector'
  | 'file_image'
  | 'file_document'
  | 'address'
  | 'address_country_city'
  | 'location'
  | 'rating'
  | 'textBlock';

export interface FieldOption {
  id: string;
  label: string;
  /** When true, respondent can enter a custom text value */
  isOther?: boolean;
}

export interface FormFieldInstance {
  id: string;
  type: FormFieldType;
  label: string;
  description: string;
  required: boolean;
  options?: FieldOption[];    // radio / checkbox / dropdown only
  children?: FormFieldInstance[]; // group only
  /** Type-specific settings persisted in form schema */
  config?: Record<string, unknown>;
  /** Optional runtime value; not persisted in schema */
  value?: string;
}

export interface FormPageInstance {
  id: string;
  title: string;
  fields: FormFieldInstance[];
  /** Survey jumps: where to go after this page when no answer jump fired — a page id or 'end' */
  next?: string;
  /** Survey jumps: an ending screen, shown after sending only when a jump leads here */
  ending?: boolean;
}

/** Drag data emitted by tool-panel items */
export interface PanelDragData {
  source: 'panel';
  fieldKey: string;
  label: string;
}

/** Drag data emitted by canvas field cards */
export interface CanvasDragData {
  source: 'canvas';
}

export type DragData = PanelDragData | CanvasDragData;

/** Existing groups remain editable, but the panel only creates individual fields. */
export type PanelFieldType = Exclude<FormFieldType, 'group'>;
export const PANEL_KEY_TO_FIELD_TYPE: Readonly<Partial<Record<string, PanelFieldType>>> = {
  input: 'shortText',
  textarea: 'longText',
  radio: 'radio',
  checkbox: 'checkbox',
  select: 'dropdown',
  yesNo: 'yesNo',
  number: 'number',
  fullName: 'fullName',
  phone: 'phone',
  email: 'email',
  dateTime: 'dateTime',
  date: 'date',
  time: 'time',
  fileVector: 'file_vector',
  fileImage: 'file_image',
  fileDocument: 'file_document',
  address: 'address',
  countryCity: 'address_country_city',
  location: 'location',
  rating: 'rating',
  textBlock: 'textBlock',
} as const;

/** Legacy separators stay in saved pages but are omitted from all views. */
export const isDivider = (field?: { type: string; config?: Record<string, unknown> }) =>
  field?.type === 'textBlock' && field.config?.variant === 'divider';

/** Project a page for display without changing the source used by save and undo. */
export function visibleFormFields(fields: FormFieldInstance[], shown?: Set<string>): FormFieldInstance[] {
  const visible: FormFieldInstance[] = [];
  for (const field of fields) {
    if (isDivider(field)) continue;
    if (field.type === 'group') {
      const children = visibleFormFields(field.children ?? [], shown);
      if (!shown || children.length) visible.push({ ...field, children });
    } else if (!shown || shown.has(field.id)) {
      visible.push(field);
    }
  }
  return visible;
}

/** Human-readable labels for each field type */
export const FIELD_TYPE_LABELS: Readonly<Record<FormFieldType, string>> = {
  shortText: 'Короткий текст',
  longText: 'Длинный текст',
  radio: 'Один вариант',
  checkbox: 'Несколько вариантов',
  dropdown: 'Выпадающий список',
  yesNo: 'Да / Нет',
  number: 'Число',
  fullName: 'Полное имя',
  phone: 'Номер телефона',
  email: 'Электронная почта',
  dateTime: 'Дата и время',
  date: 'Дата',
  time: 'Время',
  group: 'Группа полей',
  file_vector: 'Загрузка векторных файлов',
  file_image: 'Загрузка изображений',
  file_document: 'Загрузка документов',
  address: 'Адрес',
  address_country_city: 'Страна и город',
  location: 'Страна и город',
  rating: 'Оценка по шкале',
  textBlock: 'Текст без вопроса',
} as const;

/** Field types that carry an options array */
export const FIELD_TYPES_WITH_OPTIONS: ReadonlySet<FormFieldType> = new Set([
  'radio',
  'checkbox',
  'dropdown',
]);

/** Prefix for the droppable ID of each group's inner drop zone */
export const GROUP_CANVAS_PREFIX = 'group-canvas-' as const;

/** Returns true when an over-ID belongs to a group's inner drop zone */
export const isGroupCanvas = (id: string): boolean =>
  id.startsWith(GROUP_CANVAS_PREFIX);

/** Extracts the group field ID from a group canvas droppable ID */
export const groupIdFromCanvas = (id: string): string =>
  id.slice(GROUP_CANVAS_PREFIX.length);
