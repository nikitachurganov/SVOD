import { isSupportView } from '@/shared/lib/diagnosticAccess';
import { SurveyBuilderHeader } from '@/shared/ui/form-builder/SurveyBuilderHeader';
import { ContentBlock, ContentBlockHeader, ContentBlockBody } from '@/components/ui/content-block';
import { lazy, memo, startTransition, Suspense, useCallback, useEffect, useLayoutEffect, useOptimistic, useRef, useState, type ReactNode, type UIEvent } from 'react';
import { Loading } from '@/shared/ui/Loading';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { Switch } from '@/components/ui/fields/choices';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import { AppTabs as Tabs } from '@/shared/ui/AppTabs';
import { AppModal as Modal } from '@/shared/ui/AppModal';
import { SurveyEditWarning } from '@/shared/ui/survey/SurveyEditWarning';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { AiButton } from '@/shared/ui/AiButton';
import { IconButton } from '@/components/ui/icon-button';
import { Pencil, Share2 } from 'lucide-react';
import {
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
import { trackSurveyResultsError, type SurveyResultsFailure } from '../shared/analytics/goals';
import { billingErrorMessage } from '../shared/lib/billingErrors';
import { useTour } from '../components/tour/useTour';
import { useBreadcrumbEntity } from '../shared/context/breadcrumb.context';
import { useNotifications } from '../shared/context/notifications.context';
import { useOrganization } from '../shared/hooks/organization.hooks';
import { MethodologyReportModal } from '../shared/ui/survey/MethodologyReportModal';
import { ShareSurveyModal } from '../shared/ui/survey/ShareSurveyModal';
import { SurveyAiChatPanel } from '../shared/ui/survey/SurveyAiChatPanel';
import { SurveyAnalyticsTab } from '../shared/ui/survey/SurveyAnalyticsTab';
import { SurveyExternalAnalyses } from '../shared/ui/survey/SurveyExternalAnalyses';
import { SurveyFormTab } from '../shared/ui/survey/SurveyFormTab';
import { SurveyMethodologyTags } from '../shared/ui/survey/SurveyMethodologyTags';
import { SurveyOverviewTab } from '../shared/ui/survey/SurveyOverviewTab';
import { SurveyResponsesTab } from '../shared/ui/survey/SurveyResponsesTab';
import { SurveyPublicationTab } from '../shared/ui/survey/SurveyPublicationTab';
import { researchReturnDestination, researchRoute, researchViewPath, surveyHasQuestions, surveyHeaderPreview, type ResearchLocationState, type ResearchView } from '../shared/utils/researchNavigation';
import { PublicFormSkeleton, SurveyTabSkeleton, SurveyViewSkeleton } from '../shared/ui/skeletons/PageSkeletons';
import { SurveyEmptyState } from '../shared/ui/survey/SurveyEmptyState';
import { useElementWidth } from '../shared/hooks/useElementWidth';
import { SurveyStatusTag } from '../shared/ui/survey/ResearchNavigation';
import './SurveyViewPage.glass.css';

// Test skin from docs/prototypes/agent-ui.html: ?glass=1 turns it on (and is remembered), ?glass=0 turns it off
const GLASS_KEY = 'svod-survey-glass';

const useSurveyGlass = (search: string): boolean => {
  const flag = new URLSearchParams(search).get('glass');
  useEffect(() => {
    if (isSupportView) return;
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
// Keep visited panels mounted without rebuilding hidden charts. The response drawer
// lives in a portal and must still receive route changes while its panel is hidden.
const TabContent = memo(
  ({ children }: { paused: boolean; children: ReactNode }) => <>{children}</>,
  (_, next) => next.paused,
);
// The AI column with the gap before it (research-platform.css: 340px + 12px)
const AI_DOCK_WIDTH = 352;
// Less room than this for the survey itself, and the AI opens over the page instead of beside it
const MIN_SURVEY_WIDTH = 600;
const TAB_LABEL: Record<ResearchView, string> = {
  form: 'Вопросы',
  publication: 'Настройки',
  overview: 'Сводка',
  analytics: 'Аналитика',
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

const resultsFailure = (err: unknown) => {
  if (!axios.isAxiosError(err)) return { reason: 'client', http_status: 0 } as const;
  if (err.response) return { reason: 'http', http_status: err.response.status } as const;
  if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') return { reason: 'timeout', http_status: 0 } as const;
  return { reason: err.code === 'ERR_NETWORK' ? 'network' : 'client', http_status: 0 } as const;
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
  const { pathname, search, hash, state: locationState } = useLocation();
  const state = locationState as ResearchLocationState | null;
  const navigateInResearch = (to: string) => navigate(to, { state });
  // The editor hands over what it knows, so after saving the header stays and only the tab below loads
  const preview = state?.surveyPreview;
  const glass = useSurveyGlass(search);
  const { setEntityTitle, setEntityParent } = useBreadcrumbEntity();
  const { notifySuccess, notifyError } = useNotifications();
  const { canEdit, activeOrganization } = useOrganization();
  const { step: tourStep, next: tourNext } = useTour();
  const [demoBusy, setDemoBusy] = useState(false);

  // /surveys/:id[/form|/responses[/:responseId]|/analytics] — the tab lives in the address
  const route = researchRoute(pathname);
  const [activeTab, selectTab] = useOptimistic(route.view);
  const requestedTab = useRef(route.view);
  useLayoutEffect(() => {
    requestedTab.current = route.view;
  }, [pathname, route.view]);
  const switchTab = (tab: ResearchView) => {
    // Radix may request activation on both pointer down and focus before React commits.
    if (!id || tab === requestedTab.current) return;
    requestedTab.current = tab;
    startTransition(async () => {
      selectTab(tab);
      await navigateInResearch(researchViewPath(id, tab));
    });
  };
  const selectedResponseId = route.responseId ?? null;

  const [survey, setSurvey] = useState<SurveyDetail | null>(null);
  const [results, setResults] = useState<SurveyResults | null | undefined>(undefined);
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
  // Show the selected tab immediately. Mount its contents at transition priority.
  const [mountedTabs, setMountedTabs] = useState<Set<ResearchView>>(() => new Set([activeTab]));
  useEffect(() => {
    if (mountedTabs.has(activeTab)) return;
    startTransition(() => setMountedTabs((prev) => new Set(prev).add(activeTab)));
  }, [activeTab, mountedTabs]);
  const isMobile = useMediaQuery('(max-width: 767px)');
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
  const showScrollShadows = activeTab === 'form' && !isMobile;

  useLayoutEffect(() => {
    if (!bodyEl || !showScrollShadows) return;
    const updateShadows = () => {
      bodyEl.toggleAttribute('data-scroll-above', bodyEl.scrollTop > 1);
      bodyEl.toggleAttribute('data-scroll-below', bodyEl.scrollHeight - bodyEl.clientHeight - bodyEl.scrollTop > 1);
    };
    const observer = new ResizeObserver(updateShadows);
    observer.observe(bodyEl);
    const content = bodyEl.querySelector('.survey-page__container');
    if (content) observer.observe(content);
    bodyEl.addEventListener('scroll', updateShadows, { passive: true });
    updateShadows();
    return () => {
      observer.disconnect();
      bodyEl.removeEventListener('scroll', updateShadows);
      bodyEl.removeAttribute('data-scroll-above');
      bodyEl.removeAttribute('data-scroll-below');
    };
  }, [bodyEl, showScrollShadows]);

  const loadVersion = useRef(0);
  const pendingFailure = useRef<SurveyResultsFailure | null>(null);
  // Results are prefetched on every tab. Count the alert only once, when it is actually shown.
  useEffect(() => {
    if (!pendingFailure.current || results !== null || loading || error || !survey || survey.id !== id ||
        survey.organization_id !== activeOrganization?.id || !mountedTabs.has(activeTab) ||
        (activeTab !== 'analytics' && activeTab !== 'overview')) return;
    const failure = pendingFailure.current;
    pendingFailure.current = null;
    trackSurveyResultsError({ ...failure, tab: activeTab, archived: survey.status === 'archived' });
  }, [results, loading, error, survey, id, activeOrganization?.id, mountedTabs, activeTab]);

  const load = useCallback(async (retry = false) => {
    if (!id) return;
    const version = ++loadVersion.current;
    // Neither results nor an optional AI summary should block the header or form.
    pendingFailure.current = null;
    setResults(undefined);
    void getSurveyResults(id, true).catch((err: unknown) => {
      if (version === loadVersion.current) pendingFailure.current = { ...resultsFailure(err), retry };
      return null;
    }).then((data) => {
      if (version !== loadVersion.current) return;
      if (!data) pendingFailure.current ??= { reason: 'empty', http_status: 0, retry };
      setResults(data || null);
      setExcludeFlagged(true);
    });
    void getSurveyAiSummary(id).catch(() => null).then((summary) => {
      if (version === loadVersion.current) setAiSummary(summary);
    });
    try {
      const detail = await getSurveyById(id);
      if (version !== loadVersion.current) return;
      setSurvey(detail);
      setError(null);
    } catch (err) {
      if (version !== loadVersion.current) return;
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      setError(
        status === 403 || status === 404
          ? 'Опрос недоступен: он удалён или принадлежит другому аккаунту.'
          : err instanceof Error
            ? err.message
            : 'Не удалось загрузить опрос',
      );
    } finally {
      if (version === loadVersion.current) setLoading(false);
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

  if (!route.known) return <Navigate to={`/surveys/${id}`} state={state} replace />;

  const back = researchReturnDestination(state?.researchList, projectId);
  if (loading && !known) return <SurveyViewSkeleton view={activeTab} />;
  if (!known || (!loading && (error || !survey))) {
    return (
      <div style={{ padding: 'var(--space-24px)' }}>
        <Alert type="error" showIcon message={error ?? 'Опрос не найден'} action={<Button onClick={() => { setLoading(true); void load(); }}>Повторить</Button>} />
      </div>
    );
  }
  if (survey && survey.organization_id !== activeOrganization?.id) return <Alert type="warning" showIcon message="Тест находится в другом пространстве" description="Выберите нужную команду или вернитесь к проектам текущего пространства." action={<Button onClick={() => navigate('/surveys/projects')}>К проектам</Button>} />;

  const isArchived = known.status === 'archived';
  const base = `/surveys/${known.id}`;
  // A reader looks at the survey and its results: no changes, no AI
  const canChange = canEdit;
  const hasQuestions = survey ? surveyHasQuestions(survey) : preview?.hasQuestions;
  // A form that already has answers can be edited only within limits: the researcher is told before the editor opens
  // The editor draws the same header from this, so the card does not blink while the form loads
  const openEditor = () => survey && navigate(`${base}/edit`, { state: { ...state, surveyPreview: surveyHeaderPreview(survey) } });
  const startEditing = () => (known.responses_count > 0 ? setEditWarningOpen(true) : openEditor());
  const totalResponses = results?.total ?? known.responses_count;

  // The overview comes first, followed by the form, responses, analysis and settings.
  const tabItems = [
    { key: 'overview', label: 'Сводка' },
    { key: 'form', label: 'Вопросы' },
    { key: 'responses', label: <span data-tour="tab-responses">{`Ответы (${totalResponses})`}</span> },
    { key: 'analytics', label: <span data-tour="tab-analytics">Аналитика</span> },
    { key: 'publication', label: 'Настройки' },
  ];

  // The same actions on every tab, always in this order: they depend on the rights and the status of
  // the survey, never on the open tab
  // Order: preview, share, AI, edit. The AI button always stands right before the main action, here
  // «Редактировать» and «Сохранить» in the editor, so it keeps one place across the service
  const aiLabel = aiOpen ? 'Скрыть ИИ' : 'Спросить ИИ';
  const aiToggle = (iconOnly: boolean) => canChange && (
    <AiButton
      size="small"
      disabled={loading || isSupportView}
      data-ai-toggle
      aria-pressed={aiOpen}
      aria-label={iconOnly ? aiLabel : undefined}
      title={iconOnly ? aiLabel : undefined}
      onClick={() => (aiOpen ? closeAi() : setAiOpen(true))}
    >
      {iconOnly ? null : aiLabel}
    </AiButton>
  );
  const editTitle = isArchived ? 'Опрос в архиве: редактирование недоступно' : undefined;
  const renderWorkspace = (content: ReactNode, dialogs?: ReactNode) => (
    <div ref={setPageEl} onScroll={onScrollerScroll} className={`survey-page survey-page--agent-layout research-workspace${glass ? ' survey-page--glass' : ''}${aiDocked ? ' survey-page--ai-docked' : ''}`}>
      {glass && (
        <div className="sg-aurora" aria-hidden="true">
          <i className="sg-aurora__beam" />
          <i className="sg-aurora__streak" />
          <i className="sg-aurora__core" />
          <i className="sg-aurora__floor" />
        </div>
      )}
      <ContentBlock className="survey-page__main">
        <ContentBlockHeader className="survey-page__header px-0 pb-0">
          <SurveyBuilderHeader
            mode="read"
            loading={loading}
            headingRef={setHeadingEl}
            compact={isMobile}
            backLabel={back.label}
            onBack={() => navigate(back.to)}
            extraAction={!loading && tourStep === 'demo' && (
              <Button type="primary" size="small" icon={<ThunderboltOutlined />} data-tour="demo-responses"
                loading={demoBusy} onClick={() => void generateDemo()}>Сгенерировать тестовые ответы</Button>
            )}
            onPreview={hasQuestions ? () => setPreviewOpen(true) : undefined}
            onShare={isArchived || isSupportView ? undefined : () => setShareOpen(true)}
            aiAction={aiToggle(isMobile)}
            onEdit={canChange ? startEditing : undefined}
            editDisabled={isArchived}
            editTitle={editTitle}
            title={known.name}
            badge={<SurveyStatusTag survey={known} className="survey-page__status" />}
            metadata={<SurveyMethodologyTags survey={known} onOpenReport={() => setReportOpen(true)} className="order-2 basis-full" />}
          />

          {/* The tab bar lives in the header (like the registry pages); the panels are below */}
          <div className="survey-page__container">
            <div className="survey-page__tabs-row">
              <Tabs
                variant="line"
                className="survey-page__section-tabs"
                activeKey={activeTab}
                onChange={(key) => switchTab(key as ResearchView)}
                items={tabItems}
              />
              {/* On a phone the header scrolls away; the pinned tabs row then repeats the header actions as icons, in the same order */}
              {!loading && compactRow && (
                <div className="survey-page__pinned-actions">
                  {!isArchived && !isSupportView && <IconButton size="sm" variant="outline" aria-label="Поделиться" title="Поделиться" onClick={() => setShareOpen(true)}><Share2 aria-hidden="true" /></IconButton>}
                  {aiToggle(true)}
                  {canChange && !isArchived && <IconButton size="sm" aria-label="Редактировать" title="Редактировать" onClick={startEditing}><Pencil aria-hidden="true" /></IconButton>}
                </div>
              )}
            </div>
          </div>
        </ContentBlockHeader>

        <ContentBlockBody
          aria-busy={loading}
          ref={setBodyEl}
          className={`survey-page__body px-0${showScrollShadows ? ' survey-page__body--scroll-shadows' : ''}`}
          onScroll={onScrollerScroll}
        >
          {showScrollShadows && <div className="survey-page__scroll-shadow survey-page__scroll-shadow--top" aria-hidden="true" />}
          <div className="survey-page__container">
            {content}
          </div>
          {showScrollShadows && <div className="survey-page__scroll-shadow survey-page__scroll-shadow--bottom" aria-hidden="true" />}
        </ContentBlockBody>
      </ContentBlock>
      {dialogs}
    </div>
  );

  if (loading || !survey) return renderWorkspace(<SurveyTabSkeleton view={activeTab} />);

  const tabPath = (tab: ResearchView) => researchViewPath(survey.id, tab);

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

  const resultError = <Alert type="error" showIcon message="Не удалось загрузить результаты" action={<Button onClick={() => void load(true)}>Повторить</Button>} />;
  const openQuestion = (questionId: string) => {
    navigateInResearch(`${tabPath('analytics')}#question-${encodeURIComponent(questionId)}`);
  };

  // Before the first answer: what the survey needs to start collecting, by its status
  const isOpen = survey.status === 'open';
  const collectAction = isSupportView ? null : isOpen ? (
    <Button type="primary" icon={<ShareAltOutlined />} onClick={() => setShareOpen(true)}>Поделиться опросом</Button>
  ) : canChange && !isArchived ? (
    <Button onClick={() => navigateInResearch(tabPath('publication'))}>{survey.status === 'draft' ? 'Перейти к публикации' : 'Открыть приём ответов'}</Button>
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
      <Button onClick={() => navigateInResearch(tabPath('form'))}>Посмотреть форму</Button>,
    )
  ) : (
    <Loading spinning={resultsLoading}><SurveyAnalyticsTab view={view} readOnly={!canChange || isSupportView} onOpenQuestion={openQuestion} qualityControl={qualityFilter} surveyId={survey.id} results={results} excludeFlagged={excludeFlagged} aiSummary={aiSummary} aiLoading={aiLoading} aiError={aiError} onGenerateAiSummary={generateAiSummary} onOpenResponse={(responseId) => navigateInResearch(`${tabPath('responses')}/${responseId}`)} /></Loading>
  );
  const overviewPanel = !results ? resultError : results.total === 0 ? (
    // Until the first answer only the known figures and one invitation; the other metrics come with the data
    <div className="survey-overview-empty">
      <div className="survey-overview-empty__stats">
        <div className="survey-overview-empty__stat"><span>Ответов</span><strong>0</strong></div>
        <div className="survey-overview-empty__stat"><span>Вопросов в форме</span><strong>{survey.questions_count}</strong></div>
      </div>
      {noResponses('Пока нет ответов', 'Здесь появятся ключевые показатели и ИИ-инсайты: главные выводы, проблемы и цитаты со ссылками на вопросы.')}
    </div>
  ) : (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-32px)' }}>
      <SurveyOverviewTab
        survey={survey}
        results={results}
        onShare={() => setShareOpen(true)}
        onOpenTab={(tab) => navigateInResearch(tabPath(tab))}
      />
      <section id="ai-insights" aria-labelledby="ai-insights-title">
        <h3 id="ai-insights-title" className="survey-section-title">ИИ-инсайты</h3>
        {analyticsPanel('insights')}
      </section>
    </div>
  );
  const panels: Record<ResearchView, ReactNode> = {
    overview: (
      <>
        {overviewPanel}
        <SurveyExternalAnalyses key={survey.id} surveyId={survey.id} />
      </>
    ),
    publication: <SurveyPublicationTab key={survey.id} survey={survey} canEdit={canChange && !isSupportView} busy={busy} totalResponses={totalResponses} onChangeStatus={(status) => void changeStatus(status)} onDownloadCsv={() => void downloadCsv()} onArchive={() => setArchiveOpen(true)} />,
    form: (
      <SurveyFormTab
        survey={survey}
        onEdit={startEditing}
        actionsInHeader
        readOnly={!canChange}
        onPreview={() => setPreviewOpen(true)}
      />
    ),
    // No table, filters or export before the first answer: one empty state with the way to collect them
    responses: totalResponses === 0 ? noResponses('Пока нет ответов') : (
      <SurveyResponsesTab
        surveyId={survey.id}
        totalCount={totalResponses}
        selectedId={selectedResponseId}
        onOpen={(responseId) => navigateInResearch(`${tabPath('responses')}/${responseId}`)}
        onCloseDetail={() => navigateInResearch(tabPath('responses'))}
        onDownloadCsv={() => void downloadCsv()}
      />
    ),
    analytics: analyticsPanel('questions'),
  };

  return renderWorkspace(
    TAB_ORDER.filter((key) => mountedTabs.has(key) || key === activeTab).map((key) => (
      <div key={key} role="tabpanel" aria-label={TAB_LABEL[key]} hidden={key !== activeTab}>
        <TabContent paused={key !== activeTab && key !== 'responses'}>
          {!mountedTabs.has(key) || (results === undefined && (key === 'analytics' || key === 'overview'))
            ? <SurveyTabSkeleton view={key} />
            : panels[key]}
        </TabContent>
      </div>
    )),
    <>
      {canChange && <SurveyAiChatPanel
        key={survey.id}
        dock={dockAi}
        open={aiOpen}
        onClose={closeAi}
        surveyId={survey.id}
        excludeFlagged={excludeFlagged}
        suggestions={aiSuggestions}
        unavailableNote={aiUnavailableNote}
      />}

      <Modal
        open={previewOpen}
        footer={null}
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


      {reportOpen && (
        <MethodologyReportModal
          open
          onClose={() => setReportOpen(false)}
          surveyName={survey.name}
          methodologyMeta={survey.methodology_meta}
          pages={survey.pages}
        />
      )}

      <SurveyEditWarning open={editWarningOpen} onClose={() => setEditWarningOpen(false)} onEdit={openEditor} />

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
    </>,
  );
};
