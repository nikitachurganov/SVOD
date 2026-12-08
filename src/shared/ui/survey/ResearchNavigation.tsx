import type { ReactNode } from 'react';
import { Tag } from 'antd';
import { AppTabs as Tabs } from '../AppTabs';
import { AppButton as Button } from '../AppButton';
import { ArrowLeftOutlined } from '../materialIcons';
import { SurveyTabSkeleton } from '../skeletons/PageSkeletons';
import { useNavigate } from 'react-router-dom';
import type { SurveyDetail } from '../../api/surveys.api';
import { researchViewPath, type ResearchView, type SurveyHeaderPreview } from '../../utils/researchNavigation';
import { SURVEY_STATUS_LABEL, SURVEY_STATUS_COLOR } from '../../../pages/surveyStatus';

export type { SurveyHeaderPreview } from '../../utils/researchNavigation';

/** The status mark of the survey: stands right after its name in the editor header */
export const SurveyStatusTag = ({ survey, className }: { survey: Pick<SurveyDetail, 'status'>; className?: string }) => (
  <Tag color={SURVEY_STATUS_COLOR[survey.status]} className={className} style={className ? undefined : { margin: 0, flexShrink: 0 }}>
    {SURVEY_STATUS_LABEL[survey.status]}
  </Tag>
);

/** The same workflow remains visible inside the full editor. Leaving invokes its unsaved-work guard. */
export const ResearchNavigation = ({ survey, active = 'form' }: { survey: Pick<SurveyDetail, 'id' | 'responses_count'>; active?: ResearchView }) => {
  const navigate = useNavigate();
  // The same single row of tabs as on the survey page
  const items = [
    { key: 'form', label: 'Форма' },
    { key: 'overview', label: 'Аналитика' },
    { key: 'analytics', label: 'Вопросы' },
    { key: 'responses', label: `Ответы (${survey.responses_count})` },
    { key: 'publication', label: 'Настройки' },
  ];
  return <div className="research-editor-navigation"><Tabs activeKey={active} onChange={(key) => navigate(researchViewPath(survey.id, key as ResearchView))} items={items} /></div>;
};

/** The same tabs on a survey not saved yet: only the form exists, the rest opens after «Сохранить» */
export const ResearchDraftNavigation = () => {
  const later = (label: string) => <span title="Доступно после сохранения опроса">{label}</span>;
  const items = [
    { key: 'form', label: 'Форма' },
    { key: 'overview', label: later('Аналитика'), disabled: true },
    { key: 'analytics', label: later('Вопросы'), disabled: true },
    { key: 'responses', label: later('Ответы (0)'), disabled: true },
    { key: 'publication', label: later('Настройки'), disabled: true },
  ];
  return <div className="research-editor-navigation"><Tabs activeKey="form" items={items} /></div>;
};

/**
 * The survey card while the next screen of it loads: the real header (arrow, name, status, tabs) with the
 * actions of the screen being opened, inactive, and a skeleton of the tab below. The header is the same
 * on the survey page and in the editor, so nothing in it moves when one replaces the other.
 */
export const SurveyCardLoading = ({
  survey,
  view,
  actions,
  backLabel,
  onBack,
}: {
  survey: SurveyHeaderPreview;
  view: ResearchView;
  actions: ReactNode;
  backLabel: string;
  onBack: () => void;
}) => (
  <div className="survey-page survey-page--agent-layout research-workspace" aria-busy="true">
    <div className="survey-page__main">
      <header className="survey-page__header">
        <div className="research-workspace__heading survey-page__container">
          <Button type="text" className="survey-page__back-link" icon={<ArrowLeftOutlined />} aria-label={backLabel} title={backLabel} onClick={onBack} />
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
