/**
 * Helpers for editing answer jumps in the survey builder: target lists, labels, checks and
 * clean-up. The rules themselves are in ./surveyLogic.
 */
import type { FormFieldInstance, FormPageInstance } from '../types/form-builder.types';
import {
  END_TARGET,
  conditionUsage,
  questionLogic,
  type QuestionLogic,
  type Condition,
  type Operator,
  fieldOptions,
  isEnding,
  leafFields,
} from './surveyLogic';

const clip = (text: string, max = 40): string =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

/** Keep the same page name as in the editor even when the pages change order. */
export const pageLabel = (pages: FormPageInstance[], index: number): string => {
  const page = pages[index];
  if (!page) return 'Удалённая страница';
  const base = clip(page.title || (isEnding(page) ? `Завершение (стр. ${index + 1})` : `Страница ${index + 1}`));
  const first = leafFields(page.fields).find((f) => f.label.trim() || f.description.trim());
  const hint = first ? first.label.trim() || first.description.trim() : '';
  return hint ? `${base} — ${clip(hint)}` : base;
};

export interface TargetOption {
  value: string;
  label: string;
}

/** Where a page can send the respondent: only pages below it, then «Завершить опрос» */
export const targetOptions = (pages: FormPageInstance[], fromIndex: number): TargetOption[] => [
  ...pages
    .map((page, index) => ({ page, index }))
    .filter(({ index }) => index > fromIndex)
    .map(({ page, index }) => ({ value: page.id, label: pageLabel(pages, index) })),
  { value: END_TARGET, label: 'Завершить опрос' },
];

export function withQuestionLogic(field: FormFieldInstance, logic: QuestionLogic) {
  const config = { ...field.config };
  delete config.jumps;
  if (logic.show.length || logic.branches.length || logic.fallback) config.logic = logic;
  else delete config.logic;
  return config;
}

export const questionList = (pages: FormPageInstance[]) =>
  pages.flatMap((page) => isEnding(page) ? [] : leafFields(page.fields))
    .filter((field) => field.type !== 'textBlock');

export function operatorsFor(field: FormFieldInstance): Operator[] {
  const basic: Operator[] = ['answered', 'empty'];
  if (fieldOptions(field).length) return ['eq', 'neq', ...basic];
  if (field.type === 'number' || field.type === 'rating') return ['eq', 'neq', 'gt', 'lt', ...basic];
  if (['shortText', 'longText', 'email', 'phone', 'fullName'].includes(field.type)) {
    return ['eq', 'neq', 'contains', ...basic];
  }
  return basic;
}

export function newCondition(source: FormFieldInstance): Condition {
  return { fieldId: source.id, operator: operatorsFor(source)[0], value: '' };
}

export function validCondition(condition: Condition, sources: FormFieldInstance[]): boolean {
  const source = sources.find((field) => field.id === condition.fieldId);
  if (!source || !operatorsFor(source).includes(condition.operator)) return false;
  if (condition.operator === 'answered' || condition.operator === 'empty') return true;
  if (!condition.value.trim()) return false;
  const options = fieldOptions(source);
  if (options.length) return options.some((option) => option.id === condition.value);
  if (source.type === 'number' || source.type === 'rating') return Number.isFinite(Number(condition.value));
  return true;
}

function destinations(field: FormFieldInstance) {
  const { branches, fallback } = questionLogic(field);
  const targets = branches.map((branch) => branch.target);
  if (fallback) targets.push(fallback);
  return new Set(targets);
}

const mapFields = (
  fields: FormFieldInstance[],
  fn: (field: FormFieldInstance) => FormFieldInstance,
): FormFieldInstance[] =>
  fields.map((field) =>
    fn(field.children ? { ...field, children: mapFields(field.children, fn) } : field),
  );

/** After a page is deleted: jumps and «after this page» that led to it go back to the default */
export const removePageReferences = (
  pages: FormPageInstance[],
  pageId: string,
): FormPageInstance[] =>
  pages.map((page) => {
    const kept: FormPageInstance = { ...page };
    if (kept.next === pageId) delete kept.next;
    kept.fields = mapFields(page.fields, (field) => {
      if (!destinations(field).has(pageId)) return field;
      const logic = questionLogic(field);
      logic.branches = logic.branches.filter((rule) => rule.target !== pageId);
      if (logic.fallback === pageId) delete logic.fallback;
      return { ...field, config: withQuestionLogic(field, logic) };
    });
    return kept;
  });

export interface IncomingJump {
  fromPage: number;
  text: string;
}

/** Questions and page defaults leading to this page. */
export const incomingJumps = (pages: FormPageInstance[], pageId: string): IncomingJump[] => {
  const out: IncomingJump[] = [];
  pages.forEach((page, index) => {
    for (const field of leafFields(page.fields)) {
      if (destinations(field).has(pageId)) {
        out.push({ fromPage: index, text: `«${clip(field.label || 'Без названия', 30)}»` });
      }
    }
    if (page.next === pageId) out.push({ fromPage: index, text: 'после страницы' });
  });
  return out;
};

export interface LogicProblem {
  pageIndex: number;
  message: string;
  blocking?: boolean;
}

const pageIndexOf = (pages: FormPageInstance[], id: string): number =>
  pages.findIndex((p) => p.id === id);

/** Checks for the builder: jumps that will not work, screens nobody reaches */
export const logicProblems = (pages: FormPageInstance[]): LogicProblem[] => {
  const problems: LogicProblem[] = [];
  const isForward = (from: number, target: string) =>
    target === END_TARGET || pageIndexOf(pages, target) > from;

  const sources: FormFieldInstance[] = [];
  pages.forEach((page, index) => {
    const n = index + 1;
    if (isEnding(page)) {
      if (leafFields(page.fields).some((f) => f.type !== 'textBlock')) {
        problems.push({
          pageIndex: index,
          message: `На экране завершения (стр. ${n}) есть вопросы: их никто не увидит. Оставьте здесь только текст.`,
        });
      }
      return;
    }
    if (page.next && !isForward(index, page.next)) {
      problems.push({
        pageIndex: index,
        message: `Страница ${n}: «после этой страницы» ведёт на страницу выше. Переход назад не работает.`,
      });
    }
    for (const field of leafFields(page.fields)) {
      if (field.type === 'textBlock') continue;
      const logic = questionLogic(field);
      const badDisplay = logic.show.some((rule) => rule.conditions.some((c) => !validCondition(c, sources)));
      sources.push(field);
      if ((logic.branches.length && conditionUsage(logic.branches, sources).duplicates.size) ||
          (logic.show.length && conditionUsage(logic.show, sources).duplicates.size)) {
        problems.push({
          pageIndex: index,
          blocking: true,
          message: `Страница ${n}, «${clip(field.label || 'Без названия', 30)}» — условия повторяются. Измените их или удалите повтор.`,
        });
      }
      const badJump = logic.branches.some((rule) => rule.conditions.some((c) => !validCondition(c, sources)));
      if (badDisplay || badJump || [...destinations(field)].some((target) => !isForward(index, target))) {
        problems.push({
          pageIndex: index,
          message: `«${clip(field.label || 'Без названия', 30)}» — проверьте условия. Вопрос, ответ или страница больше недоступны.`,
        });
      }
      if (!logic.branches.length && !logic.show.length) continue;
      const options = fieldOptions(field);
      const labels = options.map((o) => o.label.trim().toLowerCase());
      if (new Set(labels).size !== labels.length) {
        problems.push({
          pageIndex: index,
          message: `Страница ${n}, «${clip(field.label || 'Без названия', 30)}»: у вариантов одинаковые названия. Переходы по ним могут сработать неверно.`,
        });
      }
    }
  });

  // Pages nobody reaches: walk every possible exit from the first page
  const nextInOrder = (from: number): number => {
    let k = from + 1;
    while (k < pages.length && isEnding(pages[k])) k += 1;
    return k;
  };
  const reached = new Set<number>();
  const queue = [nextInOrder(-1)];
  while (queue.length) {
    const index = queue.shift()!;
    if (index >= pages.length || reached.has(index)) continue;
    reached.add(index);
    const page = pages[index];
    if (isEnding(page)) continue;
    for (const field of leafFields(page.fields)) {
      for (const target of destinations(field)) {
        const t = pageIndexOf(pages, target);
        if (t > index) queue.push(t);
      }
    }
    if (page.next === END_TARGET) continue;
    const nextTarget = page.next ? pageIndexOf(pages, page.next) : -1;
    queue.push(nextTarget > index ? nextTarget : nextInOrder(index));
  }
  pages.forEach((page, index) => {
    if (reached.has(index) || page.fields.length === 0) return;
    problems.push({
      pageIndex: index,
      message: isEnding(page)
        ? `Экран завершения (стр. ${index + 1}) не подключён: выберите его в переходах ответа или в «после этой страницы».`
        : `Страница ${index + 1} недоступна: переходы её обходят.`,
    });
  });
  return problems;
};
