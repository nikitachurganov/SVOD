import type { SurveyListItem, SurveyStatus } from '../api/surveys.api';

const NEW_PROJECT_NAME_MIN = 3;
export const projectNameTooShort = (name: string) => Array.from(name.trim()).length < NEW_PROJECT_NAME_MIN;
export const PROJECT_NAME_HINT = `Минимум ${NEW_PROJECT_NAME_MIN} символа`;

export interface ResearchFilters {
  type?: 'survey' | 'screens' | 'all';
  scope: 'mine' | 'team';
  query: string;
  project: string;
  status: SurveyStatus | 'all';
}

export const readResearchFilters = (params: URLSearchParams): ResearchFilters => {
  const status = params.get('status');
  return {
    type: params.get('type') === 'screens' ? 'screens' : params.get('type') === 'survey' ? 'survey' : 'all',
    scope: params.get('scope') === 'team' ? 'team' : 'mine',
    query: params.get('q') ?? '',
    project: params.get('project') ?? '',
    status: status === 'draft' || status === 'open' || status === 'closed' || status === 'archived' ? status : 'all',
  };
};

const byLastUpdate = (a: SurveyListItem, b: SurveyListItem) =>
  b.updated_at.localeCompare(a.updated_at) || a.id.localeCompare(b.id);

export const selectRecentSurveys = (surveys: SurveyListItem[], limit: number) =>
  [...surveys].sort(byLastUpdate).slice(0, limit);

export const selectResearch = (surveys: SurveyListItem[], userId: string | undefined, filters: ResearchFilters) => {
  const needle = filters.query.trim().toLocaleLowerCase('ru');
  return surveys.filter((survey) =>
    (!filters.type || filters.type === 'all' || (survey.kind ?? 'survey') === filters.type) &&
    (filters.scope === 'team' || (!!userId && survey.author?.id === userId)) &&
    (filters.status === 'all' ? survey.status !== 'archived' : survey.status === filters.status) &&
    (!filters.project || survey.project_id === filters.project) &&
    (!needle || survey.name.toLocaleLowerCase('ru').includes(needle)),
  ).sort(byLastUpdate);
};
