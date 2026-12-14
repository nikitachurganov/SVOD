import type { ReactNode } from 'react';
import { Tag } from '@/components/ui/tag';
import { AppTabs as Tabs } from '../AppTabs';
import { SurveyTabSkeleton } from '../skeletons/PageSkeletons';
import { useLocation, useNavigate } from 'react-router-dom';
import type { SurveyDetail } from '../../api/surveys.api';
import { researchViewPath, type ResearchView, type SurveyHeaderPreview } from '../../utils/researchNavigation';
import { SURVEY_STATUS_LABEL } from '../../../pages/surveyStatus';

export type { SurveyHeaderPreview } from '../../utils/researchNavigation';

/** The status mark of the survey: stands right after its name in the editor header */
export const SurveyStatusTag = ({ survey, className }: { survey: Pick<SurveyDetail, 'status'>; className?: string }) => (
  <Tag tone={survey.status === 'open' ? 'success' : survey.status === 'closed' ? 'warning' : 'neutral'} className={className}>
    {SURVEY_STATUS_LABEL[survey.status]}
  </Tag>
);

/** The same workflow remains visible inside the full editor. Leaving invokes its unsaved-work guard. */
export const ResearchNavigation = ({ survey, active = 'form' }: { survey: Pick<SurveyDetail, 'id' | 'responses_count'>; active?: ResearchView }) => {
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
      <Tabs
        variant="line"
        className="w-full"
        activeKey={active}
        onChange={(key) => navigate(researchViewPath(survey.id, key as ResearchView), { state })}
        items={items}
      />
    </div>
  );
};

/** The same tabs on a survey not saved yet: only the form exists, the rest opens after «Сохранить» */
export const ResearchDraftNavigation = () => {
  const later = (label: string) => <span title="Доступно после сохранения опроса">{label}</span>;
  const items = [
    { key: 'overview', label: later('Сводка'), disabled: true },
    { key: 'form', label: 'Вопросы' },
    { key: 'responses', label: later('Ответы (0)'), disabled: true },
    { key: 'analytics', label: later('Аналитика'), disabled: true },
    { key: 'publication', label: later('Настройки'), disabled: true },
  ];
  return <div className="research-editor-navigation"><Tabs activeKey="form" items={items} /></div>;
};

/**
 * The survey card while the next screen loads, with its back button, inactive actions and a tab skeleton.
 */
export const SurveyCardLoading = ({
  survey,
  view,
  actions,
  backButton,
  actionsAboveTitle = false,
}: {
  survey: SurveyHeaderPreview;
  view: ResearchView;
  actions: ReactNode;
  backButton: ReactNode;
  actionsAboveTitle?: boolean;
}) => (
  <div className="survey-page survey-page--agent-layout research-workspace" aria-busy="true">
    <div className="survey-page__main">
      <header className="survey-page__header">
        <div className={`research-workspace__heading survey-page__container${actionsAboveTitle ? ' research-workspace__heading--toolbar' : ''}`}>
          {backButton}
          <div className="research-workspace__title">
            <h1>{survey.name}</h1>
            <SurveyStatusTag survey={survey} className={`survey-page__status survey-page__status--${survey.status}`} />
          </div>
          <div className="survey-page__actions" aria-hidden="true">{actions}</div>
        </div>
        <div className="survey-page__container">
          <div className="survey-page__tabs-row"><ResearchNavigation survey={survey} active={view} /></div>
        </div>
      </header>
      <div className="survey-page__body">
        <div className="survey-page__container"><SurveyTabSkeleton view={view} /></div>
      </div>
    </div>
  </div>
);
