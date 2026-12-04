import { lazy, startTransition, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type UIEvent } from 'react';
import { Alert, Grid, Spin, Switch, Tag } from 'antd';
import { AppTabs as Tabs } from '@/shared/ui/AppTabs';
import { AppModal as Modal } from '@/shared/ui/AppModal';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { AiGlow } from '@/shared/ui/AiGlow';
import {
  ArrowLeftOutlined,
  AutoAwesomeOutlined,
  EditOutlined,
  EyeOutlined,
  InboxOutlined,
  ShareAltOutlined,
  ThunderboltOutlined,
} from '../shared/ui/materialIcons';
import axios from 'axios';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';

import {
  archiveSurvey,
  downloadSurveyResponsesCsv,
  generateDemoResponses,
  generateSurveyAiSummary,
  getSurveyAiSummary,
  getSurveyById,
  getSurveyResults,
  setSurveyStatus,
  type SurveyAiSummary,
  type SurveyDetail,
  type SurveyResults,
} from '../shared/api/surveys.api';
import { useSubscription } from '../shared/hooks/subscription.hooks';
import { billingErrorMessage } from '../shared/lib/billingErrors';
import { useTour } from '../components/tour/useTour';
import { useBreadcrumbEntity } from '../shared/context/breadcrumb.context';
import { useNotifications } from '../shared/context/notifications.context';
import { useOrganization } from '../shared/hooks/organization.hooks';
import { AiConsentModal } from '../shared/ui/survey/AiConsentModal';
import { hasAiConsent, rememberAiConsent } from '../shared/ui/survey/aiConsent';
import { MethodologyReportModal } from '../shared/ui/survey/MethodologyReportModal';
import { ShareSurveyModal } from '../shared/ui/survey/ShareSurveyModal';
import { SurveyAiChatPanel } from '../shared/ui/survey/SurveyAiChatPanel';
import { SurveyAnalyticsTab } from '../shared/ui/survey/SurveyAnalyticsTab';
import { SurveyFormTab } from '../shared/ui/survey/SurveyFormTab';
import { SurveyOverviewTab } from '../shared/ui/survey/SurveyOverviewTab';
import { SurveyResponsesTab } from '../shared/ui/survey/SurveyResponsesTab';
import { SurveyPublicationTab } from '../shared/ui/survey/SurveyPublicationTab';
import { researchRoute, researchViewPath, surveyHeaderPreview, type ResearchView, type SurveyHeaderPreview } from '../shared/utils/researchNavigation';
import { PublicFormSkeleton, SurveyTabSkeleton, SurveyViewSkeleton } from '../shared/ui/skeletons/PageSkeletons';
import { SurveyEmptyState } from '../shared/ui/survey/SurveyEmptyState';
import { useElementWidth } from '../shared/hooks/useElementWidth';
import { SURVEY_STATUS_COLOR, SURVEY_STATUS_LABEL } from './surveyStatus';
import { SurveyCardLoading } from '../shared/ui/survey/ResearchNavigation';
import './SurveyViewPage.glass.css';

// Test skin from docs/prototypes/agent-ui.html: ?glass=1 turns it on (and is remembered), ?glass=0 turns it off
const GLASS_KEY = 'svod-survey-glass';

const useSurveyGlass = (search: string): boolean => {
  const flag = new URLSearchParams(search).get('glass');
  useEffect(() => {
    try {
      if (flag === '1') localStorage.setItem(GLASS_KEY, '1');
      else if (flag === '0') localStorage.removeItem(GLASS_KEY);
    } catch {
      /* private mode: the flag then lives only in the address */
    }
  }, [flag]);
  if (flag === '1') return true;
  if (flag === '0') return false;
  try {
    return localStorage.getItem(GLASS_KEY) === '1';
  } catch {
    return false;
  }
};

// The respondent form (and its form runtime) is needed only when the author opens the preview
const PublicSurveyPage = lazy(() => import('./PublicSurveyPage').then((m) => ({ default: m.PublicSurveyPage })));

const TAB_ORDER: ResearchView[] = ['overview', 'form', 'publication', 'responses', 'analytics'];
// How long the active tab plate rolls (duration-300 in components/ui/tabs.tsx)
const TAB_SWITCH_MS = 300;
// The AI column with the gap before it (research-platform.css: 340px + 12px)
const AI_DOCK_WIDTH = 352;
// Less room than this for the survey itself, and the AI opens over the page instead of beside it
const MIN_SURVEY_WIDTH = 600;
const TAB_LABEL: Record<ResearchView, string> = {
  form: 'Форма',
  publication: 'Настройки',
  overview: 'Аналитика',
  analytics: 'Вопросы',
  responses: 'Ответы',
};
const TEXT_FIELD_TYPES = new Set(['shortText', 'longText']);
// Prompts that need open answers, offered only when the form has text questions
const needsTextAnswers = (prompt: string) => /цитат|текстов|открытых/i.test(prompt);

/** Starter questions for «Спросить ИИ» that fit the tab the user is looking at */
const AI_SUGGESTIONS: Partial<Record<ResearchView, string[]>> = {
  overview: [
    'Какие главные выводы по результатам опроса?',
    'Какие выводы можно сделать, а какие пока нельзя?',
    'Что чаще всего критикуют в открытых ответах? Приведи цитаты',
  ],
  form: [
    'Какие главные выводы по результатам опроса?',
    'Какие вопросы чаще всего пропускали?',
    'Чем различаются ответы разных групп респондентов?',
  ],
  responses: [
    'Какие вопросы чаще всего пропускали?',
    'Покажи основные проблемы из текстовых ответов',
    'Чем различаются ответы разных групп респондентов?',
  ],
  analytics: [
    'Какие главные выводы по результатам опроса?',
    'Чем различаются ответы разных групп респондентов?',
    'Что чаще всего критикуют в открытых ответах? Приведи цитаты',
  ],
  publication: [
    'Какие главные выводы по результатам опроса?',
    'Какие вопросы чаще всего пропускали?',
    'Какие выводы можно сделать, а какие пока нельзя?',
  ],
};

const aiErrorMessage = (err: unknown): string => {
  const billing = billingErrorMessage(err);
  if (billing) return billing;
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail;
    if (detail === 'no_responses') return 'Пока нет ответов для анализа.';
    if (typeof detail === 'string') return detail;
    if (err.code === 'ECONNABORTED') return 'ИИ отвечает слишком долго. Попробуйте ещё раз.';
  }
  return 'Не удалось получить ответ ИИ. Попробуйте ещё раз.';
};

export const SurveyViewPage = () => {
  const { id } = useParams<{ id: string }>();
  const { activeOrganization } = useOrganization();
  return <SurveyViewContent key={`${activeOrganization?.id}:${id}`} />;
};

const SurveyViewContent = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { pathname, search, hash, state } = useLocation();
  // The editor hands over what it knows, so after saving the header stays and only the tab below loads
  const preview = (state as { surveyPreview?: SurveyHeaderPreview } | null)?.surveyPreview;
  const glass = useSurveyGlass(search);
  const { setEntityTitle, setEntityParent } = useBreadcrumbEntity();
  const { notifySuccess, notifyError } = useNotifications();
  const { canEdit, activeOrganization } = useOrganization();
  const { step: tourStep, next: tourNext } = useTour();
  const [demoBusy, setDemoBusy] = useState(false);

  // /surveys/:id[/form|/responses[/:responseId]|/analytics] — the tab lives in the address
  const route = researchRoute(pathname);
  const activeTab = route.view;
  const selectedResponseId = route.responseId ?? null;

  const [survey, setSurvey] = useState<SurveyDetail | null>(null);
  const [results, setResults] = useState<SurveyResults | null>(null);
  const [excludeFlagged, setExcludeFlagged] = useState(true);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [editWarningOpen, setEditWarningOpen] = useState(false);
  const [aiSummary, setAiSummary] = useState<SurveyAiSummary | null>(null);
  const { refresh: refreshSubscription } = useSubscription();
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  // Tabs opened at least once stay mounted (hidden), keeping their filters and paging.
  // A tab opened for the first time switches at once and shows a skeleton; its panel mounts only
  // after the tab plate has rolled over, so the heavy render never holds the tab itself back
  const [mountedTabs, setMountedTabs] = useState<Set<ResearchView>>(() => new Set([activeTab]));
  useEffect(() => {
    if (mountedTabs.has(activeTab)) return;
    const timer = window.setTimeout(
      () => startTransition(() => setMountedTabs((prev) => new Set(prev).add(activeTab))),
      TAB_SWITCH_MS,
    );
    return () => window.clearTimeout(timer);
  }, [activeTab, mountedTabs]);
  // An action that needs the researcher's OK to send the survey data to the external AI
  const [pendingAi, setPendingAi] = useState<(() => void) | null>(null);
  const isMobile = Grid.useBreakpoint().md === false;
  const controlSize = isMobile ? 'large' : 'middle';
  // A jump from an insight to its question waits until the «Вопросы» panel has mounted:
  // on the first visit it appears only after the tab switch
  const analyticsMounted = mountedTabs.has('analytics');
  useEffect(() => {
    if (activeTab !== 'analytics' || !hash || loading || !analyticsMounted) return;
    let target: string;
    try { target = decodeURIComponent(hash.slice(1)); } catch { return; }
    const frame = requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
    return () => cancelAnimationFrame(frame);
  }, [activeTab, hash, loading, results, analyticsMounted]);

  // The room the page really has (the side menu takes part of the screen): the AI sits beside the
  // survey only while the survey keeps enough width, otherwise it opens over the page
  const [pageEl, setPageEl] = useState<HTMLDivElement | null>(null);
  const [bodyEl, setBodyEl] = useState<HTMLDivElement | null>(null);
  const pageWidth = useElementWidth(pageEl);
  const dockAi = !isMobile && pageWidth - AI_DOCK_WIDTH >= MIN_SURVEY_WIDTH;
  const aiDocked = dockAi && aiOpen;
  const closeAi = () => {
    setAiOpen(false);
    // Keyboard focus goes back to the button that opened the assistant
    requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-ai-toggle]')?.focus());
  };

  // Each tab keeps its own scroll position: the panels share one scroll area, so it is saved per
  // tab while scrolling and put back when the tab is shown again
  // Each tab keeps its own scroll position. On a phone the whole page scrolls (only the tabs row is
  // pinned), on wider screens the body under the header does
  const [headingEl, setHeadingEl] = useState<HTMLDivElement | null>(null);
  const [actionsPinned, setActionsPinned] = useState(false);
  const scroller = isMobile ? pageEl : bodyEl;
  const scrollByTab = useRef<Partial<Record<ResearchView, number>>>({});
  useLayoutEffect(() => {
    if (!scroller) return;
    const saved = scrollByTab.current[activeTab] ?? 0;
    // A switch made from the pinned tabs on a phone keeps them pinned instead of jumping to the title
    const headingEnd = isMobile && headingEl
      ? headingEl.getBoundingClientRect().bottom - scroller.getBoundingClientRect().top + scroller.scrollTop
      : 0;
    scroller.scrollTop = Math.max(saved, Math.min(scroller.scrollTop, headingEnd));
  }, [activeTab, scroller, isMobile, headingEl]);
  const onScrollerScroll = (event: UIEvent<HTMLDivElement>) => {
    const element = event.currentTarget;
    if (element !== scroller) return;
    scrollByTab.current[activeTab] = element.scrollTop;
    // On a phone the title with the actions scrolls away: the pinned row then shows the main actions
    if (isMobile && headingEl) setActionsPinned(headingEl.getBoundingClientRect().bottom <= element.getBoundingClientRect().top + 1);
  };
  const compactRow = isMobile && actionsPinned;

  const withAiConsent = (action: () => void) => {
    if (id && hasAiConsent(id)) action();
    else setPendingAi(() => action);
  };

  const confirmAi = () => {
    if (id) rememberAiConsent(id);
    pendingAi?.();
    setPendingAi(null);
  };

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [detail, aggregated, summary] = await Promise.all([
        getSurveyById(id),
        getSurveyResults(id, true).catch(() => null),
        // A missing summary is not an error — it just was not generated yet
        getSurveyAiSummary(id).catch(() => null),
      ]);
      setSurvey(detail);
      setResults(aggregated);
      setAiSummary(summary);
      setExcludeFlagged(true);
      setError(null);
    } catch (err) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      setError(
        status === 403 || status === 404
          ? 'Опрос недоступен: он удалён или принадлежит другому аккаунту.'
          : err instanceof Error
            ? err.message
            : 'Не удалось загрузить опрос',
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  const changeExcludeFlagged = async (value: boolean) => {
    if (!id) return;
    setExcludeFlagged(value);
    setResultsLoading(true);
    try {
      setResults(await getSurveyResults(id, value));
    } catch {
      setExcludeFlagged(!value);
      notifyError('Не удалось обновить результаты');
    } finally {
      setResultsLoading(false);
    }
  };

  const generateAiSummary = async (force: boolean) => {
    if (!survey) return;
    setAiLoading(true);
    setAiError(null);
    try {
      setAiSummary(await generateSurveyAiSummary(survey.id, { excludeFlagged, force }));
    } catch (err) {
      setAiError(aiErrorMessage(err));
    } finally {
      setAiLoading(false);
      void refreshSubscription();
    }
  };

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  // Until the survey loads, the breadcrumbs take the name and project from the screen it was opened from
  const known = survey ?? (preview?.id === id ? preview : null);
  useEffect(() => {
    setEntityTitle(known?.name ?? null);
  }, [known?.name, setEntityTitle]);

  const projectId = known?.project_id;
  const projectName = known?.project_name;
  useEffect(() => {
    setEntityParent(
      projectId && projectName
        ? { title: projectName, path: `/surveys/projects/${projectId}` }
        : null,
    );
  }, [projectId, projectName, setEntityParent]);

  const changeStatus = async (status: 'draft' | 'open' | 'closed') => {
    if (!survey) return;
    setBusy(true);
    try {
      const updated = await setSurveyStatus(survey.id, status);
      setSurvey(updated);
      notifySuccess(
        status === 'open'
          ? 'Опрос опубликован'
          : status === 'closed'
            ? 'Приём ответов остановлен'
            : 'Опрос возвращён в черновики',
      );
    } catch (err) {
      const detail = (err as { response?: { data?: { detail?: string } } }).response?.data?.detail;
      notifyError(
        'Не удалось изменить статус',
        detail === 'survey_has_no_questions' ? 'В опросе нет вопросов.' : undefined,
      );
    } finally {
      setBusy(false);
    }
  };

  /** Guided tour only: test answers, so that the person has something to analyse right away */
  const generateDemo = async () => {
    if (!survey) return;
    setDemoBusy(true);
    try {
      await generateDemoResponses(survey.id);
      await load();
    } catch (err) {
      const detail = axios.isAxiosError(err) ? err.response?.data?.detail : undefined;
      if (detail === 'survey_has_responses') {
        // Real answers are never mixed with test ones: carry on with what the survey already has
        notifySuccess('В опросе уже есть ответы', 'Продолжим с ними');
        tourNext();
      } else {
        notifyError(
          'Не удалось создать тестовые ответы',
          detail === 'survey_not_published' ? 'Сначала опубликуйте опрос.' : undefined,
        );
      }
    } finally {
      setDemoBusy(false);
    }
  };

  const handleArchive = async () => {
    if (!survey) return;
    setBusy(true);
    try {
      await archiveSurvey(survey.id);
      notifySuccess('Опрос перемещён в архив');
      navigate(`/surveys/projects/${survey.project_id}`);
    } catch {
      notifyError('Не удалось переместить опрос в архив');
      setBusy(false);
    }
  };

  const downloadCsv = async () => {
    if (!survey) return;
    try {
      await downloadSurveyResponsesCsv(survey.id, survey.name);
    } catch {
      notifyError('Не удалось скачать ответы');
    }
  };

  if (!route.known) return <Navigate to={`/surveys/${id}`} replace />;

  if (loading) {
    if (!preview || preview.id !== id) return <SurveyViewSkeleton view={activeTab} />;
    // The survey page's own actions, inactive until it loads
    const size = isMobile ? 'large' : 'middle';
    return (
      <SurveyCardLoading
        survey={preview}
        view={activeTab}
        backLabel="Вернуться к проекту"
        onBack={() => navigate(`/surveys/projects/${preview.project_id}`)}
        actions={
          <>
            <Button size={size} icon={<EyeOutlined />} disabled />
            {preview.status !== 'archived' && <Button size={size} icon={<ShareAltOutlined />} disabled />}
            {canEdit && <Button size={size} className="survey-ai-toggle" icon={<AutoAwesomeOutlined />} disabled>Спросить ИИ</Button>}
            {canEdit && <Button size={size} type="primary" icon={<EditOutlined />} disabled>Редактировать</Button>}
          </>
        }
      />
    );
  }

  if (error || !survey) {
    return (
      <div style={{ padding: 24 }}>
        <Alert type="error" showIcon message={error ?? 'Опрос не найден'} action={<Button onClick={() => { setLoading(true); void load(); }}>Повторить</Button>} />
      </div>
    );
  }
  if (survey.organization_id !== activeOrganization?.id) return <Alert type="warning" showIcon message="Исследование находится в другом пространстве" description="Выберите нужную команду или вернитесь к проектам текущего пространства." action={<Button onClick={() => navigate('/surveys/projects')}>К проектам</Button>} />;

  const isArchived = survey.status === 'archived';
  const base = `/surveys/${survey.id}`;
  // A reader looks at the survey and its results: no changes, no AI
  const canChange = canEdit;
  const tabPath = (tab: ResearchView) => researchViewPath(survey.id, tab);
  const hasQuestions = survey.questions_count > 0 && survey.pages.some((page) => page.fields.length > 0);
  // A form that already has answers can be edited only within limits: the researcher is told before the editor opens
  // The editor draws the same header from this, so the card does not blink while the form loads
  const openEditor = () => navigate(`${base}/edit`, { state: { surveyPreview: surveyHeaderPreview(survey) } });
  const startEditing = () => (survey.responses_count > 0 ? setEditWarningOpen(true) : openEditor());
  const totalResponses = results?.total ?? survey.responses_count;

  const qualityFilter = (
    <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
      Исключать ответы с серьёзными замечаниями
      <Switch
        size="small"
        checked={excludeFlagged}
        onChange={(value) => void changeExcludeFlagged(value)}
        disabled={resultsLoading}
      />
    </label>
  );

  // The assistant offers only what the data allows: nothing to analyse before the first answer (or when the
  // quality filter leaves none), and no prompts about quotes when the form has no text questions
  const usedResponses = results ? results.used : totalResponses;
  const hasTextQuestions = survey.pages.some((page) =>
    page.fields.some((field) => TEXT_FIELD_TYPES.has(field.type) || (field.children ?? []).some((child) => TEXT_FIELD_TYPES.has(child.type))),
  );
  const aiUnavailableNote = totalResponses === 0
    ? 'Анализ станет доступен после первых ответов: тогда агент сможет сопоставить группы, посчитать различия и найти цитаты.'
    : usedResponses === 0
      ? 'Все ответы исключены фильтром качества. Отключите «Исключать ответы с серьёзными замечаниями» во вкладке «Вопросы», чтобы анализировать их.'
      : undefined;
  const aiSuggestions = (AI_SUGGESTIONS[activeTab] ?? AI_SUGGESTIONS.overview ?? []).filter((prompt) => hasTextQuestions || !needsTextAnswers(prompt));

  // One row for the whole study: the builder, the views of the results, the settings last.
  // «Аналитика» is the overview with the AI insights under it
  const tabItems = [
    { key: 'form', label: 'Форма' },
    { key: 'overview', label: 'Аналитика' },
    { key: 'analytics', label: <span data-tour="tab-analytics">Вопросы</span> },
    { key: 'responses', label: <span data-tour="tab-responses">{`Ответы (${totalResponses})`}</span> },
    { key: 'publication', label: 'Настройки' },
  ];

  const resultError = <Alert type="error" showIcon message="Не удалось загрузить результаты" action={<Button onClick={() => void load()}>Повторить</Button>} />;
  const openQuestion = (questionId: string) => {
    navigate(`${tabPath('analytics')}#question-${encodeURIComponent(questionId)}`);
  };

  // Before the first answer: what the survey needs to start collecting, by its status
  const isOpen = survey.status === 'open';
  const collectAction = isOpen ? (
    <Button type="primary" icon={<ShareAltOutlined />} onClick={() => setShareOpen(true)}>Поделиться опросом</Button>
  ) : canChange && !isArchived ? (
    <Button onClick={() => navigate(tabPath('publication'))}>{survey.status === 'draft' ? 'Перейти к публикации' : 'Открыть приём ответов'}</Button>
  ) : null;
  const collectNote = isOpen
    ? 'Отправьте ссылку респондентам — их ответы появятся здесь.'
    : survey.status === 'draft'
      ? 'Опрос ещё не опубликован: опубликуйте его в настройках, чтобы начать сбор ответов.'
      : survey.status === 'closed'
        ? 'Приём ответов остановлен. Откройте его снова в настройках, чтобы собирать ответы.'
        : 'Опрос в архиве и не принимает ответы.';
  const noResponses = (title: string, about?: string, extra?: ReactNode) => (
    <SurveyEmptyState
      title={title}
      description={about ? <>{about} {collectNote}</> : collectNote}
      actions={collectAction || extra ? <>{collectAction}{extra}</> : undefined}
    />
  );

  const analyticsPanel = (view: 'questions' | 'insights') => !results ? resultError : results.total === 0 ? (
    noResponses(
      'Здесь появится статистика по каждому вопросу',
      'Распределения ответов, средние значения, показатели методик и сравнение групп считаются по собранным ответам.',
      <Button onClick={() => navigate(tabPath('form'))}>Посмотреть форму</Button>,
    )
  ) : (
    <Spin spinning={resultsLoading}><SurveyAnalyticsTab view={view} readOnly={!canChange} onOpenQuestion={openQuestion} qualityControl={qualityFilter} surveyId={survey.id} results={results} excludeFlagged={excludeFlagged} aiSummary={aiSummary} aiLoading={aiLoading} aiError={aiError} onGenerateAiSummary={(force) => withAiConsent(() => void generateAiSummary(force))} onOpenResponse={(responseId) => navigate(`${tabPath('responses')}/${responseId}`)} /></Spin>
  );
  const panels: Record<ResearchView, ReactNode> = {
    overview: !results ? resultError : results.total === 0 ? (
      // Until the first answer only the known figures and one invitation; the other metrics come with the data
      <div className="survey-overview-empty">
        <div className="survey-overview-empty__stats">
          <div className="survey-overview-empty__stat"><span>Ответов</span><strong>0</strong></div>
          <div className="survey-overview-empty__stat"><span>Вопросов в форме</span><strong>{survey.questions_count}</strong></div>
        </div>
        {noResponses('Пока нет ответов', 'Здесь появятся ключевые показатели и ИИ-инсайты: главные выводы, проблемы и цитаты со ссылками на вопросы.')}
      </div>
    ) : (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
        <SurveyOverviewTab
          survey={survey}
          results={results}
          onShare={() => setShareOpen(true)}
          onOpenTab={(tab) => navigate(tabPath(tab))}
        />
        <section id="ai-insights" aria-labelledby="ai-insights-title">
          <h3 id="ai-insights-title" className="survey-section-title">ИИ-инсайты</h3>
          {analyticsPanel('insights')}
        </section>
      </div>
    ),
    publication: <SurveyPublicationTab key={survey.id} survey={survey} canEdit={canChange} busy={busy} totalResponses={totalResponses} onChangeStatus={(status) => void changeStatus(status)} onDownloadCsv={() => void downloadCsv()} onArchive={() => setArchiveOpen(true)} />,
    form: (
      <SurveyFormTab
        survey={survey}
        onEdit={startEditing}
        actionsInHeader
        readOnly={!canChange}
        onPreview={() => setPreviewOpen(true)}
        onOpenReport={() => setReportOpen(true)}
      />
    ),
    // No table, filters or export before the first answer: one empty state with the way to collect them
    responses: totalResponses === 0 ? noResponses('Пока нет ответов') : (
      <SurveyResponsesTab
        surveyId={survey.id}
        totalCount={totalResponses}
        selectedId={selectedResponseId}
        onOpen={(responseId) => navigate(`${tabPath('responses')}/${responseId}`)}
        onCloseDetail={() => navigate(tabPath('responses'))}
        onDownloadCsv={() => void downloadCsv()}
      />
    ),
    analytics: analyticsPanel('questions'),
  };

  const backToProject = (
      <Button type="text" className="survey-page__back-link" icon={<ArrowLeftOutlined />} aria-label="Вернуться к проекту" title="Вернуться к проекту" onClick={() => navigate(`/surveys/projects/${survey.project_id}`)} />
  );
  const surveyStatus = (
      <Tag color={SURVEY_STATUS_COLOR[survey.status]} className={`survey-page__status survey-page__status--${survey.status}`}>
        {SURVEY_STATUS_LABEL[survey.status]}
      </Tag>
  );
  // The same actions on every tab, always in this order: they depend on the rights and the status of
  // the survey, never on the open tab
  // Order: preview, share, AI, edit. The AI button always stands right before the main action, here
  // «Редактировать» and «Сохранить» in the editor, so it keeps one place across the service
  const aiLabel = aiOpen ? 'Скрыть ИИ' : 'Спросить ИИ';
  const aiToggle = (iconOnly: boolean) => canChange && (
    <Button
      className="survey-ai-toggle bg-[color:var(--app-surface-accent)] hover:bg-[color:var(--app-surface-hover)] dark:bg-[color:var(--app-surface-accent)] dark:hover:bg-[color:var(--app-surface-hover)] aria-pressed:border-primary dark:aria-pressed:border-primary"
      size={controlSize}
      icon={<><AutoAwesomeOutlined /><AiGlow /></>}
      data-ai-toggle
      aria-pressed={aiOpen}
      aria-label={iconOnly ? aiLabel : undefined}
      title={iconOnly ? aiLabel : undefined}
      onClick={() => (aiOpen ? closeAi() : setAiOpen(true))}
    >
      {iconOnly ? null : aiLabel}
    </Button>
  );
  const editTitle = isArchived ? 'Опрос в архиве: редактирование недоступно' : undefined;
  const surveyActions = (
    <div className="survey-page__actions">
      {tourStep === 'demo' && <Button type="primary" size={controlSize} icon={<ThunderboltOutlined />} data-tour="demo-responses" loading={demoBusy} onClick={() => void generateDemo()}>Сгенерировать тестовые ответы</Button>}
      {/* Preview and share are icons, like the preview in the editor header: the group stays short and fits beside the title */}
      {hasQuestions && <Button size={controlSize} icon={<EyeOutlined />} aria-label="Предпросмотр" title="Предпросмотр" onClick={() => setPreviewOpen(true)} />}
      {!isArchived && <Button size={controlSize} icon={<ShareAltOutlined />} aria-label="Поделиться" title="Поделиться" data-tour="share-survey" onClick={() => setShareOpen(true)} />}
      {aiToggle(false)}
      {canChange && <Button type="primary" size={controlSize} icon={<EditOutlined />} disabled={isArchived} title={editTitle} onClick={startEditing}>Редактировать</Button>}
    </div>
  );

  return (
    <div ref={setPageEl} onScroll={onScrollerScroll} className={`survey-page survey-page--agent-layout research-workspace${glass ? ' survey-page--glass' : ''}${aiDocked ? ' survey-page--ai-docked' : ''}`}>
      {glass && (
        <div className="sg-aurora" aria-hidden="true">
          <i className="sg-aurora__beam" />
          <i className="sg-aurora__streak" />
          <i className="sg-aurora__core" />
          <i className="sg-aurora__floor" />
        </div>
      )}
      <div className="survey-page__main">
      <header className="survey-page__header">
        {/* The name and the status stay together on the left; the actions move to the next line as one group */}
        <div ref={setHeadingEl} className="research-workspace__heading survey-page__container">
          {backToProject}
          <div className="research-workspace__title">
            <h1>{survey.name}</h1>
            {surveyStatus}
          </div>
          {surveyActions}
        </div>

        {/* The tab bar lives in the header (like the registry pages); the panels are below */}
        <div className="survey-page__container">
          <div className="survey-page__tabs-row">
            <Tabs className="survey-page__section-tabs" activeKey={activeTab} onChange={(key) => navigate(tabPath(key as ResearchView))} items={tabItems} />
            {/* On a phone the header scrolls away; the pinned tabs row then repeats the header actions as icons, in the same order */}
            {compactRow && (
              <div className="survey-page__pinned-actions">
                {!isArchived && <Button icon={<ShareAltOutlined />} aria-label="Поделиться" title="Поделиться" onClick={() => setShareOpen(true)} />}
                {aiToggle(true)}
                {canChange && !isArchived && <Button type="primary" icon={<EditOutlined />} aria-label="Редактировать" title="Редактировать" onClick={startEditing} />}
              </div>
            )}
          </div>
        </div>
      </header>

      <div
        ref={setBodyEl}
        className="survey-page__body"
        onScroll={onScrollerScroll}
      >
        <div className="survey-page__container">
          {/* Visited tabs stay mounted, so filters and pages survive a switch of tabs */}
          {TAB_ORDER.filter((key) => mountedTabs.has(key) || key === activeTab).map((key) => (
            <div key={key} role="tabpanel" aria-label={TAB_LABEL[key]} hidden={key !== activeTab}>
              {mountedTabs.has(key) ? panels[key] : <SurveyTabSkeleton view={key} />}
            </div>
          ))}
        </div>
      </div>
      </div>

      {canChange && <SurveyAiChatPanel
        key={survey.id}
        dock={dockAi}
        agentContext={{
          name: survey.name,
          meta: [
            SURVEY_STATUS_LABEL[survey.status],
            `${survey.questions_count} вопр.`,
            survey.methodology_names?.join(' + '),
          ]
            .filter(Boolean)
            .join(' · '),
        }}
        open={aiOpen}
        onClose={closeAi}
        requestConsent={withAiConsent}
        surveyId={survey.id}
        excludeFlagged={excludeFlagged}
        suggestions={aiSuggestions}
        unavailableNote={aiUnavailableNote}
      />}

      <Modal
        open={previewOpen}
        footer={null}
        centered
        destroyOnClose
        width={1000}
        className="survey-preview-modal"
        title={null}
        closable={false}
        styles={{ container: { padding: 0, overflow: 'hidden' }, body: { padding: 0 } }}
        onCancel={() => setPreviewOpen(false)}
      >
        <Suspense fallback={<PublicFormSkeleton embedded />}>
          <PublicSurveyPage preview surveyId={survey.id} onClose={() => setPreviewOpen(false)} />
        </Suspense>
      </Modal>
      <ShareSurveyModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        publicToken={survey.public_token}
        status={survey.status}
        onPublish={canChange && hasQuestions ? () => void changeStatus('open') : undefined}
        publishUnavailable={!canChange ? 'Опубликовать опрос могут владелец и редакторы команды.' : !hasQuestions ? 'В опросе пока нет вопросов: добавьте их в конструкторе, затем опубликуйте опрос.' : undefined}
        closedNote="Приём ответов остановлен: чтобы снова принимать ответы, откройте приём во вкладке «Настройки»."
        publishing={busy}
      />

      <AiConsentModal open={pendingAi !== null} onConfirm={confirmAi} onCancel={() => setPendingAi(null)} />

      {reportOpen && (
        <MethodologyReportModal
          open
          onClose={() => setReportOpen(false)}
          surveyName={survey.name}
          methodologyMeta={survey.methodology_meta}
          pages={survey.pages}
        />
      )}

      <Modal
        open={editWarningOpen}
        title="По опросу уже есть ответы"
        okText="Открыть редактор"
        cancelText="Отмена"
        onCancel={() => setEditWarningOpen(false)}
        onOk={() => {
          setEditWarningOpen(false);
          openEditor();
        }}
      >
        <p style={{ marginTop: 0 }}>
          Менять формулировки, добавлять вопросы и варианты можно. Удалять вопросы, менять их тип и
          удалять варианты нельзя — иначе старые ответы потеряют смысл.
        </p>
        <p style={{ marginBottom: 0 }}>
          Каждый ответ хранит форму в том виде, в каком её видел респондент, поэтому уже полученные
          ответы не изменятся.
        </p>
      </Modal>

      <Modal
        open={archiveOpen}
        title="Переместить в архив?"
        okText="В архив"
        cancelText="Отмена"
        okButtonProps={{ danger: true, loading: busy, icon: <InboxOutlined /> }}
        onCancel={() => setArchiveOpen(false)}
        onOk={() => void handleArchive()}
      >
        <p>
          Опрос перестанет принимать ответы, ссылка для респондентов перестанет работать.
          Собранные ответы сохранятся.
        </p>
      </Modal>
    </div>
  );
};
