import { useCallback, useMemo, useState } from 'react';
import { leafFields, nextStep, questionLogic, surveyPath, type LogicPage, type Step } from './surveyLogic';

function watchedIds(pages: LogicPage[]) {
  const ids = new Set<string>();
  for (const page of pages) {
    for (const field of leafFields(page.fields)) {
      const { show, branches } = questionLogic(field);
      for (const rule of [...show, ...branches]) {
        for (const condition of rule.conditions) ids.add(condition.fieldId);
      }
    }
  }
  return [...ids];
}

export interface SurveyNavigation {
  /** Index in `pages` of the page shown now, or -1 when no page has fields */
  current: number;
  shown: Set<string>;
  isFirst: boolean;
  /** No page after this one with the current answers: the button sends the answers */
  isLast: boolean;
  /** 0-based position of the current page on the path, and the path length with current answers */
  position: number;
  total: number;
  /** Moves on with the given answers; returns where it went */
  goNext: (values: Record<string, unknown>) => Step;
  goBack: () => void;
  reset: () => void;
  /** Feed live form values: re-renders only when an answer that drives a jump changes */
  onValuesChange: (values: Record<string, unknown>) => void;
}

export const useSurveyNavigation = (pages: LogicPage[]): SurveyNavigation => {
  const [active, setActive] = useState(-1);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const watched = useMemo(() => watchedIds(pages), [pages]);
  const path = useMemo(() => surveyPath(pages, answers), [pages, answers]);
  const position = Math.max(0, path.pages.indexOf(active));
  const current = path.pages[position] ?? -1;

  const onValuesChange = useCallback((values: Record<string, unknown>) => {
    if (!watched.length) return;
    const picked = Object.fromEntries(watched.map((id) => [id, values[id]]));
    setAnswers((prev) => JSON.stringify(prev) === JSON.stringify(picked) ? prev : picked);
  }, [watched]);

  const goNext = useCallback((values: Record<string, unknown>): Step => {
    onValuesChange(values);
    const step = nextStep(pages, current, values);
    if (step.kind === 'page') setActive(step.index);
    return step;
  }, [pages, current, onValuesChange]);

  return {
    current,
    shown: path.shown,
    position,
    total: path.pages.length,
    isFirst: position === 0,
    isLast: position >= path.pages.length - 1,
    goNext,
    goBack: () => setActive(path.pages[position - 1] ?? -1),
    reset: () => {
      setActive(-1);
      setAnswers({});
    },
    onValuesChange,
  };
};
