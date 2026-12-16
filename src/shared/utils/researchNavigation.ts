import type { SurveyDetail } from '../api/surveys.api';

export type ResearchView = 'form' | 'publication' | 'overview' | 'analytics' | 'responses';
export type ResearchSection = 'builder' | 'publication' | 'results';

/** Keep respondent and legacy author links valid while giving results a separate URL space. */
export function researchRoute(pathname: string): { view: ResearchView; section: ResearchSection; responseId?: string; known: boolean } {
  const parts = pathname.replace(/\/$/, '').split('/');
  const [, , , segment, detail, responseId] = parts;
  if (parts.length > 6) return { view: 'form', section: 'builder', known: false };
  if (!segment || segment === 'form') return { view: 'form', section: 'builder', known: !detail };
  if (segment === 'publication') return { view: 'publication', section: 'publication', known: !detail };
  if (segment === 'responses') return { view: 'responses', section: 'results', responseId: detail, known: !responseId };
  if (segment === 'analytics') return { view: 'analytics', section: 'results', known: !detail };
  if (segment === 'results') {
    // «ИИ-инсайты» are a part of «Аналитика» (the overview) now: their old links open it
    const view = detail === 'questions' ? 'analytics' : detail === 'responses' ? 'responses' : 'overview';
    return { view, section: 'results', responseId: view === 'responses' ? responseId : undefined, known: (!detail || ['overview', 'questions', 'responses', 'insights'].includes(detail)) && (view === 'responses' || !responseId) };
  }
  return { view: 'form', section: 'builder', known: false };
}

export function researchViewPath(id: string, view: ResearchView): string {
  const base = `/surveys/${id}`;
  if (view === 'form') return base;
  if (view === 'publication') return `${base}/publication`;
  return `${base}/results/${view === 'analytics' ? 'questions' : view}`;
}

/** What one survey screen already knows about the survey: enough to draw the header of the next one while it loads
 *  (survey page → editor, editor → survey page after saving or going back) */
export type SurveyHeaderPreview = Pick<SurveyDetail,
  'id' | 'name' | 'status' | 'responses_count' | 'project_id' | 'project_name' |
  'category_id' | 'category_name' | 'methodology_summary'
> & { hasQuestions: boolean };

export type ResearchLocationState = {
  researchList?: { pathname: string; search: string; title?: string };
  surveyPreview?: SurveyHeaderPreview;
};

export function researchReturnDestination(list: ResearchLocationState['researchList'], projectId?: string) {
  if (list && /^\/surveys\/studies\/?$/.test(list.pathname)) {
    return { to: list, label: 'Вернуться к тестам' };
  }
  if (list && /^\/surveys\/projects\/[^/]+\/?$/.test(list.pathname)) {
    return { to: list, label: 'Вернуться к проекту' };
  }
  return projectId
    ? { to: `/surveys/projects/${projectId}`, label: 'Вернуться к проекту' }
    : { to: '/surveys/studies', label: 'Вернуться к тестам' };
}

export const surveyHasQuestions = (survey: SurveyDetail) =>
  survey.questions_count > 0 && survey.pages.some((page) => page.fields.length > 0);

export const surveyHeaderPreview = (survey: SurveyDetail): SurveyHeaderPreview => ({
  id: survey.id,
  name: survey.name,
  category_id: survey.category_id,
  category_name: survey.category_name,
  methodology_summary: survey.methodology_summary,
  hasQuestions: surveyHasQuestions(survey),
  status: survey.status,
  responses_count: survey.responses_count,
  project_id: survey.project_id,
  project_name: survey.project_name,
});
