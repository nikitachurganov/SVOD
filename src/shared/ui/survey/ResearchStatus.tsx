import { SURVEY_STATUS_LABEL } from '@/pages/surveyStatus';
import type { SurveyStatus } from '@/shared/api/surveys.api';

export function ResearchStatus({ status, responseCount = 0 }: { status: SurveyStatus; responseCount?: number }) {
  return (
    <span className="app-research-status-text min-w-[72px] whitespace-nowrap text-xs font-normal text-muted-foreground sm:text-[13px]">
      {SURVEY_STATUS_LABEL[status]}{responseCount > 0 && ` · ${responseCount} отв.`}
    </span>
  );
}
