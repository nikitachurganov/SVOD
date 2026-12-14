import type { Meta } from '@storybook/react-vite';
import { SurveyOverviewTab } from '../src/shared/ui/survey/SurveyOverviewTab';
import { SurveyFormTab } from '../src/shared/ui/survey/SurveyFormTab';
import { SurveyEditWarning } from '../src/shared/ui/survey/SurveyEditWarning';
import { SurveyMethodologyTags } from '../src/shared/ui/survey/SurveyMethodologyTags';
import { SurveyPublicationTab } from '../src/shared/ui/survey/SurveyPublicationTab';
import { SurveyResponsesTab } from '../src/shared/ui/survey/SurveyResponsesTab';
import { ResponseCard } from '../src/shared/ui/survey/ResponseCard';
import { SurveyResponseDrawer } from '../src/shared/ui/survey/SurveyResponseDrawer';
import { SurveyAnalyticsTab } from '../src/shared/ui/survey/SurveyAnalyticsTab';
import { SurveyQuantTab } from '../src/shared/ui/survey/SurveyQuantTab';
import { SurveyExternalAnalyses } from '../src/shared/ui/survey/SurveyExternalAnalyses';
import { AnalyticsCard } from '../src/shared/ui/survey/AnalyticsCard';
import { MetricCard } from '../src/shared/ui/survey/MetricCard';
import { DailyResponsesChart, ScaleHistogram, SegmentPieChart, GroupMeansChart } from '../src/shared/ui/survey/SurveyCharts';
import { DistributionBars } from '../src/shared/ui/survey/DistributionBars';
import { QuestionTextAnswers } from '../src/shared/ui/survey/QuestionTextAnswers';
import { SurveyAiChatPanel } from '../src/shared/ui/survey/SurveyAiChatPanel';
import { AiModelSelect } from '../src/shared/ui/survey/AiModelSelect';
import { MethodologyPickerModal } from '../src/shared/ui/survey/MethodologyPickerModal';
import { MethodologyReportModal } from '../src/shared/ui/survey/MethodologyReportModal';
import { example } from './story';
import { field, results, survey } from './fixtures';
import { noop } from './callbacks';

export default { id: 'components-analytics', title: 'Components/Responses and Analytics' } satisfies Meta;

const options = results.questions[0].options;

export const Overview = example('shared/ui/survey/SurveyOverviewTab', () => <SurveyOverviewTab survey={survey} results={results} onShare={noop} onOpenTab={noop} />);
export const EditWarning = example('shared/ui/survey/SurveyEditWarning', () => <SurveyEditWarning open onClose={noop} onEdit={noop} />);
export const Form = example('shared/ui/survey/SurveyFormTab', () => <SurveyFormTab survey={survey} onEdit={noop} onPreview={noop} actionsInHeader />);
export const Publication = example('shared/ui/survey/SurveyPublicationTab', () => <SurveyPublicationTab survey={survey} canEdit busy={false} totalResponses={2} onChangeStatus={noop} onDownloadCsv={noop} onArchive={noop} />);
export const PublicationDraft = example('shared/ui/survey/SurveyPublicationTab', () => <SurveyPublicationTab survey={{ ...survey, status: 'draft' }} canEdit busy={false} totalResponses={0} onChangeStatus={noop} onDownloadCsv={noop} onArchive={noop} />);
export const PublicationClosed = example('shared/ui/survey/SurveyPublicationTab', () => <SurveyPublicationTab survey={{ ...survey, status: 'closed' }} canEdit busy={false} totalResponses={2} onChangeStatus={noop} onDownloadCsv={noop} onArchive={noop} />);
export const Responses = example(['shared/ui/survey/SurveyResponsesTab', 'shared/ui/survey/ResponseCard'], () => <SurveyResponsesTab surveyId={survey.id} totalCount={2} selectedId={null} onOpen={noop} onCloseDetail={noop} onDownloadCsv={noop} />);
export const ResponseRows = example('shared/ui/survey/ResponseCard', () => <div className="sv-ui grid gap-2.5">{(['ok', 'review', 'flagged'] as const).map((quality_status, index) => <ResponseCard key={quality_status} response={{ id: `5397b836-2146-413e-830d-2f4f6878044${index}`, number: index + 1, submitted_at: '2026-12-14T01:13:00', duration_seconds: index === 1 ? null : 45, quality_flags: null, quality_status, answers: {}, preview: [] }} selected={false} onOpen={noop} />)}</div>);
export const ResponseDrawer = example('shared/ui/survey/SurveyResponseDrawer', () => <SurveyResponseDrawer surveyId={survey.id} responseId="response-0" onClose={noop} onNavigate={noop} />, { figma: 'components-analytics--response-drawer' });
export const Metric = example('shared/ui/survey/MetricCard', () => <MetricCard metric={{
  id: 'csat', name: 'CSAT', value: 75, unit: '%', n: 24, details: {}, interpretation: 'Доля удовлетворённых клиентов',
}} />, { figma: 'components-analytics--metric' });
export const Analytics = example(['shared/ui/survey/SurveyAnalyticsTab', 'shared/ui/survey/MetricCard'], () => <SurveyAnalyticsTab surveyId={survey.id} results={results} excludeFlagged aiSummary={null} aiLoading={false} aiError={null} onGenerateAiSummary={noop} onOpenResponse={noop} qualityControl={null} />);
export const AiInsights = example('shared/ui/survey/SurveyAnalyticsTab', () => <SurveyAnalyticsTab view="insights" surveyId={survey.id} results={results} excludeFlagged aiSummary={null} aiLoading={false} aiError={null} onGenerateAiSummary={noop} onOpenResponse={noop} qualityControl={null} />);
export const Quantitative = example(['shared/ui/survey/SurveyQuantTab', 'shared/ui/survey/CrosstabView'], () => <SurveyQuantTab surveyId={survey.id} results={results} excludeFlagged onOpenResponse={noop} />);
export const ExternalAnalyses = example('shared/ui/survey/SurveyExternalAnalyses', () => <SurveyExternalAnalyses surveyId={survey.id} />);
export const ChartCard = example(['shared/ui/survey/AnalyticsCard', 'shared/ui/survey/SurveyCharts'], () => <AnalyticsCard title="Динамика ответов"><DailyResponsesChart days={results.responses_by_day} /></AnalyticsCard>);
export const Charts = example('shared/ui/survey/SurveyCharts', () => <div className="grid gap-8 md:grid-cols-2"><DailyResponsesChart days={results.responses_by_day} /><ScaleHistogram distribution={[{ value: 1, count: 1 }, { value: 2, count: 4 }]} /><SegmentPieChart options={options} /><GroupMeansChart groups={[{ label: 'Доставка', mean: 4.5 }, { label: 'Поддержка', mean: 3.8 }]} /></div>);
export const Distribution = example('shared/ui/survey/DistributionBars', () => <DistributionBars options={options} label={field.label} />);
export const QuestionAnswers = example('shared/ui/survey/QuestionTextAnswers', () => <QuestionTextAnswers surveyId={survey.id} fieldId={field.id} excludeFlagged onOpenResponse={noop} />);
export const AiChat = example('shared/ui/survey/SurveyAiChatPanel', () => <SurveyAiChatPanel open onClose={noop} surveyId={survey.id} excludeFlagged />);
export const AiModels = example('shared/ui/survey/AiModelSelect', () => <AiModelSelect />);
export const Methodologies = example('shared/ui/survey/MethodologyPickerModal', () => <MethodologyPickerModal open selectedIds={[]} onCancel={noop} onConfirm={noop} />);
export const MethodologyReport = example('shared/ui/survey/MethodologyReportModal', () => <MethodologyReportModal open onClose={noop} surveyName={survey.name} methodologyMeta={null} pages={survey.pages} />);
export const MethodologyTags = example('shared/ui/survey/SurveyMethodologyTags', () => <SurveyMethodologyTags
  survey={{ category_id: 'customer-experience', category_name: 'Клиентский опыт', methodology_summary: {
    category_id: 'customer-experience', category_name: 'Клиентский опыт', goals: ['Измерить удовлетворённость'],
    methodologies: [{ id: 'csat', name: 'CSAT', questions_count: 1, survey_level: false, summary: 'Оценка удовлетворённости' }],
    warnings: [], standards_note: '',
  } }}
  onOpenReport={noop}
/>);
