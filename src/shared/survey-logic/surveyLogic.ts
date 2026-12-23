/**
 * Answer-based jumps between survey pages (pure functions, no runtime imports).
 *
 * The same rules live in `backend/app/services/survey_logic.py`; both are checked against
 * `backend/tests/fixtures/survey_logic_cases.json` (`npm run test:logic` and pytest).
 *
 * - config.logic.show controls visibility, config.logic.branches lists destinations.
 *   Legacy config.jumps maps a single answer option to a page id or 'end'.
 * - `page.next` is where to go after the page when no jump fired (default: the next page).
 * - A page with `ending: true` is an ending screen: shown after the answers are sent, only when a
 *   jump or `next` leads to it. Going in order skips it.
 * - Jumps work only forward; an unknown or backward target is ignored.
 * - A page without fields is passed through: never shown, but its `next` applies.
 */

export const END_TARGET = 'end';
export const JUMP_FIELD_TYPES: ReadonlySet<string> = new Set(['radio', 'dropdown', 'yesNo']);
const OTHER_PREFIX = '__other__:';

export interface LogicOption {
  id: string;
  label: string;
  isOther?: boolean;
}

const YES_NO_OPTIONS: LogicOption[] = [
  { id: 'yes', label: 'Да' },
  { id: 'no', label: 'Нет' },
];

/** The part of a field the rules need: fits both FormFieldInstance and the stored payload */
export interface LogicField {
  id?: string;
  type: string;
  label?: string;
  options?: Array<LogicOption | string>;
  children?: LogicField[];
  config?: Record<string, unknown>;
}

export interface LogicPage {
  id: string;
  title?: string;
  fields: LogicField[];
  next?: string;
  ending?: boolean;
}

export type Step = { kind: 'page'; index: number } | { kind: 'end'; ending: number | null };

export const leafFields = <F extends LogicField>(fields: F[] | undefined): F[] => {
  const out: F[] = [];
  const walk = (list: F[] | undefined) => {
    for (const field of list ?? []) {
      if (field.type === 'group') walk(field.children as F[] | undefined);
      else out.push(field);
    }
  };
  walk(fields);
  return out;
};

export const isEnding = (page: LogicPage | undefined): boolean => page?.ending === true;

export const fieldOptions = (field: LogicField): LogicOption[] => {
  if (field.type === 'yesNo' && !field.options?.length) return YES_NO_OPTIONS;
  return (field.options ?? []).filter(
    (o): o is LogicOption => typeof o === 'object' && o !== null && typeof o.id === 'string',
  );
};

export const jumpsOf = (field: LogicField): Record<string, string> => {
  if (!JUMP_FIELD_TYPES.has(field.type)) return {};
  const raw = field.config?.jumps;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === 'string' && value) out[key] = value;
  }
  return out;
};

/**
 * The option a one-answer question was answered with: accepts the live form value (an option id,
 * or `{ selected }` when the question has «Другое») and the stored one (a label, `__other__:text`).
 */
export const chosenOptionId = (field: LogicField, value: unknown): string | null => {
  let raw: unknown = value;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const selected = (raw as { selected?: unknown }).selected;
    raw = typeof selected === 'string' ? selected : null;
  }
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const text = raw.trim();
  const options = fieldOptions(field);
  if (options.some((o) => o.id === text)) return text;
  if (text.startsWith(OTHER_PREFIX)) return options.find((o) => o.isOther)?.id ?? null;
  const lowered = text.toLowerCase();
  return options.find((o) => String(o.label ?? '').trim().toLowerCase() === lowered)?.id ?? null;
};

export type Operator = 'eq' | 'neq' | 'contains' | 'gt' | 'lt' | 'answered' | 'empty';

export interface Condition {
  fieldId: string;
  operator: Operator;
  value: string;
}

export interface Rule {
  conditions: Condition[];
  match?: 'all' | 'any';
}

export interface Branch extends Rule {
  target: string;
}

export interface QuestionLogic {
  show: Rule[];
  branches: Branch[];
  fallback?: string;
}

/** Index one action type at a time. A shared part of distinct AND rules is a warning only. */
export function conditionUsage(rules: Rule[], sources: LogicField[]) {
  const duplicates = new Set<number>();
  const repeated = new Set<Condition>();
  const used = new Set<string>();
  const alternatives = new Set<string>();
  const byId = new Map(sources.map((source) => [source.id, source]));
  const seen = new Set<string>();
  function keyOf({ fieldId, operator, value }: Condition) {
    const source = byId.get(fieldId);
    if (!source) return;
    const unary = operator === 'empty' || operator === 'answered';
    if (!unary && !value.trim()) return;
    let expected: string | number = '';
    if (!unary) {
      if (source.type === 'number' || source.type === 'rating') expected = Number(value);
      else expected = fieldOptions(source).length ? value : value.trim().toLowerCase();
    }
    return JSON.stringify([fieldId, operator, expected]);
  }
  rules.forEach(({ conditions, match }, index) => {
    const parts = new Set<string>();
    for (const condition of conditions) {
      const key = keyOf(condition);
      if (!key) continue;
      if (used.has(key)) repeated.add(condition);
      used.add(key);
      if (parts.has(key)) duplicates.add(index);
      if (conditions.length === 1 || match === 'any') {
        if (alternatives.has(key)) duplicates.add(index);
        alternatives.add(key);
      }
      parts.add(key);
    }
    if (parts.size !== conditions.length) return;
    const key = JSON.stringify([parts.size > 1 && match === 'any', [...parts].sort()]);
    if (seen.has(key)) duplicates.add(index);
    seen.add(key);
  });
  return {
    duplicates,
    repeated,
    isUsed: (condition: Condition) => used.has(keyOf(condition) ?? ''),
  };
}

const isRule = (rule: Rule): boolean =>
  Array.isArray(rule?.conditions) && rule.conditions.length > 0 &&
  rule.conditions.every((c) => typeof c?.fieldId === 'string' && typeof c.value === 'string');

/** Read existing option jumps as rules, without rewriting the saved survey. */
export function questionLogic(field: LogicField): QuestionLogic {
  const raw = field.config?.logic as Partial<QuestionLogic> | undefined;
  if (raw && typeof raw === 'object') {
    return {
      show: Array.isArray(raw.show) ? raw.show.filter(isRule) : [],
      branches: Array.isArray(raw.branches)
        ? raw.branches.filter((rule) => isRule(rule) && typeof rule.target === 'string')
        : [],
      fallback: typeof raw.fallback === 'string' ? raw.fallback : undefined,
    };
  }
  return {
    show: [],
    branches: Object.entries(jumpsOf(field)).map(([value, target]) => ({
      target,
      conditions: [{ fieldId: field.id ?? '', operator: 'eq', value }],
    })),
  };
}

type Answers = Record<string, unknown>;

function matchesCondition(condition: Condition, source: LogicField, answer: unknown): boolean {
  const { operator, value } = condition;
  let raw = answer;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    if ('selected' in raw) raw = raw.selected;
    else if ('value' in raw) raw = raw.value;
  }
  const values = Array.isArray(raw) ? raw : [raw];
  const filled = values.filter((item) => item != null && String(item).trim() !== '');
  if (operator === 'empty') return !filled.length;
  if (operator === 'answered') return !!filled.length;
  if (!filled.length) return false;
  const text = String(filled[0]).trim().toLowerCase();
  const expected = value.trim().toLowerCase();
  if (operator === 'gt') return Number(text) > Number(expected);
  if (operator === 'lt') return Number(text) < Number(expected);
  if (operator === 'contains') return text.includes(expected);
  let equal = text === expected;
  if (source.type === 'number' || source.type === 'rating') {
    equal = Number(text) === Number(expected);
  } else if (fieldOptions(source).length) {
    equal = filled.some((item) => chosenOptionId(source, item) === value);
  }
  return operator === 'neq' ? !equal : operator === 'eq' && equal;
}

export interface SurveyPath {
  pages: number[];
  ending: number | null;
  shown: Set<string>;
}

/** Resolve visibility in question order. Skipped answers cannot trigger later rules. */
export function surveyPath(pages: LogicPage[], answers: Answers): SurveyPath {
  const path: SurveyPath = { pages: [], ending: null, shown: new Set() };
  const pageIndex = new Map(pages.map((page, index) => [page.id, index]));
  const sources = new Map<string, LogicField>();
  const pending = new Set<number>();
  const matches = (rule: Rule) => {
    const test = (condition: Condition) => {
      const source = sources.get(condition.fieldId);
      return !!source && matchesCondition(condition, source, answers[condition.fieldId]);
    };
    return rule.match === 'any' ? rule.conditions.some(test) : rule.conditions.every(test);
  };

  for (let index = 0; index < pages.length; index++) {
    const page = pages[index];
    if (isEnding(page) || (pending.size && !pending.has(index))) continue;
    pending.delete(index);
    const targets: string[] = [];
    let visible = false;
    for (const field of leafFields(page.fields)) {
      const logic = questionLogic(field);
      if (logic.show.length && !logic.show.some(matches)) continue;
      // A decorative separator alone must not create an empty step.
      if (field.type !== 'textBlock' || field.config?.variant !== 'divider') visible = true;
      if (!field.id) continue;
      path.shown.add(field.id);
      sources.set(field.id, field);
      const fired = logic.branches.filter(matches);
      if (fired.length) targets.push(...fired.map((branch) => branch.target));
      else if (logic.fallback) targets.push(logic.fallback);
    }
    if (visible) path.pages.push(index);
    if (!targets.length && !pending.size && page.next) targets.push(page.next);

    // All forward destinations are visited once, in survey order. An ending only
    // wins if no question pages remain. Prefer a named ending to the default.
    let finish = false;
    let ending: number | null = null;
    for (const target of targets) {
      if (target === END_TARGET) {
        finish = true;
        continue;
      }
      const to = pageIndex.get(target);
      if (to === undefined || to <= index) continue;
      if (isEnding(pages[to])) {
        finish = true;
        ending ??= to;
      } else {
        pending.add(to);
      }
    }
    if (finish && !pending.size) {
      path.ending = ending;
      break;
    }
  }
  return path;
}

export function nextStep(pages: LogicPage[], current: number, answers: Answers): Step {
  const path = surveyPath(pages, answers);
  const next = path.pages.find((index) => index > current);
  return next === undefined ? { kind: 'end', ending: path.ending } : { kind: 'page', index: next };
}

export const shownFieldIds = (pages: LogicPage[], answers: Answers): Set<string> =>
  surveyPath(pages, answers).shown;

/** Answers only for the questions on the respondent's path: a branch left behind is not sent */
export const pruneAnswers = (
  pages: LogicPage[],
  liveValues: Record<string, unknown>,
  answers: Record<string, unknown>,
): Record<string, unknown> => {
  const shown = shownFieldIds(pages, liveValues);
  return Object.fromEntries(Object.entries(answers).filter(([id]) => shown.has(id)));
};

export const hasLogic = (pages: LogicPage[]): boolean =>
  pages.some(
    (page) =>
      isEnding(page) ||
      Boolean(page.next) ||
      leafFields(page.fields).some((f) => Boolean(f.config?.logic) || Object.keys(jumpsOf(f)).length > 0),
  );
