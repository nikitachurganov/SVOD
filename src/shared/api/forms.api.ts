import type {
  FieldOption,
  FormFieldInstance,
  FormFieldType,
  FormPageInstance,
} from '../types/form-builder.types';

// ─── Types ────────────────────────────────────────────────────────────────────

/** Shape of a single field stored inside a page (jsonb column) */
export interface CreateFormFieldPayload {
  /** Stable field ID persisted in JSON. Optional for legacy data. */
  id?: string;
  type: string;
  label: string;
  placeholder?: string;
  required: boolean;
  /**
   * Options for radio / checkbox / dropdown.
   * New shape: array of { id, label } objects to keep option IDs stable.
   * Legacy shape: array of plain label strings.
   */
  options?: Array<string | { id: string; label: string; isOther?: boolean }>;
  /** Child fields — only present for group-type fields */
  children?: CreateFormFieldPayload[];
  /** Type-specific settings persisted in form schema */
  config?: Record<string, unknown>;
}

/** Single page (step) stored in JSON column */
export interface CreateFormPagePayload {
  id: string;
  title: string;
  fields: CreateFormFieldPayload[];
  /** Survey jumps: page id or 'end' after this page (see shared/survey-logic) */
  next?: string;
  /** Survey jumps: an ending screen */
  ending?: boolean;
}

// ─── Field converters ─────────────────────────────────────────────────────────

/**
 * Recursively maps a list of FormFieldInstance objects to the flat payload
 * shape the API column expects (used inside pages).
 */
export const mapFieldsToPayload = (
  instances: FormFieldInstance[],
): CreateFormFieldPayload[] =>
  instances.map((inst) => ({
    id: inst.id,
    type: inst.type,
    label: inst.label,
    placeholder: inst.description || undefined,
    required: inst.required,
    options: inst.options?.map((opt) => ({
      id: opt.id,
      label: opt.label,
      isOther: opt.isOther || undefined,
    })),
    config: inst.config,
    children:
      inst.type === 'group' && inst.children?.length
        ? mapFieldsToPayload(inst.children)
        : undefined,
  }));

/**
 * Reverses mapFieldsToPayload — converts stored payload back to
 * FormFieldInstance so the builder / preview can render it.
 */
export function payloadToInstance(
  payload: CreateFormFieldPayload,
): FormFieldInstance {
  const rawType = payload.type;
  const normalizedType =
    rawType === 'fileUpload' || rawType === 'file'
      ? 'file_document'
      : (rawType as FormFieldType);

  const fieldId =
    typeof payload.id === 'string' && payload.id.trim()
      ? payload.id
      : crypto.randomUUID();

  const options: FieldOption[] | undefined = payload.options
    ? payload.options.map((opt) => {
        if (typeof opt === 'string') {
          return {
            id: crypto.randomUUID(),
            label: opt,
          };
        }
        return {
          id:
            typeof opt.id === 'string' && opt.id.trim()
              ? opt.id
              : crypto.randomUUID(),
          label: opt.label,
          isOther: typeof opt === 'object' && 'isOther' in opt && opt.isOther ? true : undefined,
        };
      })
    : undefined;

  return {
    id: fieldId,
    type: normalizedType as FormFieldType,
    label: payload.label,
    description: payload.placeholder ?? '',
    required: payload.required,
    options,
    config: payload.config,
    children: payload.children?.map(payloadToInstance),
  };
}

/**
 * Maps the in-app page tree to the API payload structure.
 */
export const mapPagesToPayload = (
  pages: FormPageInstance[],
): CreateFormPagePayload[] =>
  pages.map((page, index) => ({
    id: page.id,
    title: page.title || `Страница ${index + 1}`,
    fields: mapFieldsToPayload(page.fields),
    ...(page.next ? { next: page.next } : {}),
    ...(page.ending ? { ending: true } : {}),
  }));

/**
 * Converts stored page payloads back to in-app FormPageInstance objects.
 */
export const pagesPayloadToInstances = (
  pages: CreateFormPagePayload[],
): FormPageInstance[] =>
  pages.map((page, index) => ({
    id: page.id || crypto.randomUUID(),
    title: page.title || `Страница ${index + 1}`,
    fields: (page.fields ?? []).map(payloadToInstance),
    ...(typeof page.next === 'string' && page.next ? { next: page.next } : {}),
    ...(page.ending === true ? { ending: true } : {}),
  }));

// ─── AI builder chat ──────────────────────────────────────────────────────────

export interface FormAiChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface FormAiBuildResponse {
  reply: string;
  title: string | null;
  /** null — the model did not change the form */
  pages: Array<{ title: string; fields: CreateFormFieldPayload[] }> | null;
}
