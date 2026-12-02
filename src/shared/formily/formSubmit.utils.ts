import type { FormFieldInstance } from '../types/form-builder.types';
import {
  getOtherOption,
  hasOtherOption,
  parseCheckboxValue,
  parseRadioValue,
} from '../utils/choiceField.utils';

const OTHER_PREFIX = '__other__:';

export const serializeFormValue = (val: unknown): unknown => {
  if (val === null || val === undefined) return null;
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return val;
  }
  if (typeof val === 'object' && val !== null) {
    if ('format' in val && typeof (val as { format?: unknown }).format === 'function') {
      const formatFn = (val as { format: (pattern: string) => string }).format;
      if ('showTime' in (val as object)) {
        return formatFn('YYYY-MM-DD HH:mm');
      }
      return formatFn('YYYY-MM-DD');
    }
    if ('toISOString' in val && typeof (val as { toISOString?: unknown }).toISOString === 'function') {
      return (val as { toISOString: () => string }).toISOString();
    }
    if (Array.isArray(val)) {
      return val.map(serializeFormValue);
    }
  }
  return val;
};

export const serializeFormValues = (
  raw: Record<string, unknown>,
): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    out[key] = serializeFormValue(value);
  }
  return out;
};

const serializeChoiceValue = (
  value: unknown,
  field: FormFieldInstance,
): string | string[] | null => {
  const options = field.options ?? [];
  if (!options.length) return null;

  if (field.type === 'radio') {
    const parsed = parseRadioValue(value);
    if (!parsed.selected) return null;

    const otherOption = getOtherOption(options);
    if (otherOption && parsed.selected === otherOption.id) {
      const trimmed = (typeof parsed.otherText === 'string' ? parsed.otherText : '').trim();
      return trimmed ? `${OTHER_PREFIX}${trimmed}` : null;
    }

    return options.find((opt) => opt.id === parsed.selected)?.label ?? null;
  }

  if (field.type === 'checkbox') {
    const parsed = parseCheckboxValue(value);
    if (parsed.selected.length === 0) return [];

    const otherOption = getOtherOption(options);
    const labels: string[] = [];

    for (const id of parsed.selected) {
      if (otherOption && id === otherOption.id) {
        const trimmed = (typeof parsed.otherText === 'string' ? parsed.otherText : '').trim();
        if (trimmed) labels.push(`${OTHER_PREFIX}${trimmed}`);
        continue;
      }
      const label = options.find((opt) => opt.id === id)?.label;
      if (label) labels.push(label);
    }

    // Ensure “Другое” always goes last in stored value.
    labels.sort((a, b) => {
      const aOther = a.startsWith(OTHER_PREFIX);
      const bOther = b.startsWith(OTHER_PREFIX);
      if (aOther && !bOther) return 1;
      if (!aOther && bOther) return -1;
      return 0;
    });

    return labels;
  }

  return null;
};

export const serializeFormValuesWithFields = (
  raw: Record<string, unknown>,
  fields: FormFieldInstance[],
): Record<string, unknown> => {
  const fieldMap = new Map<string, FormFieldInstance>();
  for (const field of fields) fieldMap.set(field.id, field);

  const out: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(raw)) {
    const meta = fieldMap.get(key);
    if (meta && (meta.type === 'radio' || meta.type === 'checkbox') && hasOtherOption(meta.options)) {
      out[key] = serializeChoiceValue(value, meta);
      continue;
    }
    if (meta && (meta.type === 'radio' || meta.type === 'checkbox')) {
      out[key] = serializeChoiceValue(value, meta);
      continue;
    }
    out[key] = serializeFormValue(value);
  }

  return out;
};
