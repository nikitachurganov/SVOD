import { Tabs, Tag } from 'antd';
import { useNavigate } from 'react-router-dom';
import type { SurveyDetail } from '../../api/surveys.api';
import { SURVEY_STATUS_LABEL, SURVEY_STATUS_COLOR } from '../../../pages/surveyStatus';

/** The status mark of the survey: stands right after its name in the editor header */
export const SurveyStatusTag = ({ survey }: { survey: SurveyDetail }) => (
  <Tag color={SURVEY_STATUS_COLOR[survey.status]} style={{ margin: 0, flexShrink: 0 }}>
    {SURVEY_STATUS_LABEL[survey.status]}
  </Tag>
);

/** The same workflow remains visible inside the full editor. Leaving invokes its unsaved-work guard. */
export const ResearchNavigation = ({ survey }: { survey: SurveyDetail }) => {
  const navigate = useNavigate();
  return <div className="research-editor-navigation"><Tabs activeKey="builder" onChange={(key) => navigate(`/surveys/${survey.id}/${key === 'publication' ? 'publication' : 'results/overview'}`)} items={[{ key: 'builder', label: 'Конструктор' }, { key: 'publication', label: 'Публикация' }, { key: 'results', label: 'Результаты' }]} /></div>;
};
