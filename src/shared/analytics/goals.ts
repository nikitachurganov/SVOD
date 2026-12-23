export type SurveyResultsFailure = {
  reason: 'http' | 'network' | 'timeout' | 'empty' | 'client';
  http_status: number;
  retry: boolean;
};

export const trackSurveyResultsError = (params: SurveyResultsFailure & {
  tab: 'overview' | 'analytics';
  archived: boolean;
}): void => {
  console.warn('survey_results_error', params);
};
