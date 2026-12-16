import { Tag } from '@/components/ui/tag';
import { AppTabs as Tabs } from '../AppTabs';
import { useLocation, useNavigate } from 'react-router-dom';
import type { SurveyDetail } from '../../api/surveys.api';
import { researchViewPath, type ResearchView, type SurveyHeaderPreview } from '../../utils/researchNavigation';
import { SURVEY_STATUS_LABEL } from '../../../pages/surveyStatus';

export type { SurveyHeaderPreview } from '../../utils/researchNavigation';

/** Survey status in the header. */
export const SurveyStatusTag = ({ survey, className }: { survey: Pick<SurveyDetail, 'status'>; className?: string }) => (
  <Tag tone={survey.status === 'open' ? 'success' : survey.status === 'closed' ? 'warning' : 'neutral'} className={className}>
    {SURVEY_STATUS_LABEL[survey.status]}
  </Tag>
);

/** The same workflow remains visible inside the full editor. Leaving invokes its unsaved-work guard. */
export const ResearchNavigation = ({ survey, active = 'form' }: { survey: SurveyHeaderPreview; active?: ResearchView }) => {
  const navigate = useNavigate();
  const { state } = useLocation();
  // The same single row of tabs as on the survey page
  const items = [
    { key: 'overview', label: 'Сводка' },
    { key: 'form', label: 'Вопросы' },
    { key: 'responses', label: `Ответы (${survey.responses_count})` },
    { key: 'analytics', label: 'Аналитика' },
    { key: 'publication', label: 'Настройки' },
  ];
  return (
    <div className="research-editor-navigation min-w-0 flex-1">
      {/* Returning focus after cancelling the unsaved-changes dialog must not restart navigation. */}
      <Tabs
        activationMode="manual"
        variant="line"
        className="w-full"
        activeKey={active}
        onChange={(key) => navigate(researchViewPath(survey.id, key as ResearchView), {
          state: { ...state, surveyPreview: survey },
        })}
        items={items}
      />
    </div>
  );
};
