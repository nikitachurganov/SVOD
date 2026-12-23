import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppCard } from '@/shared/ui/AppCard';
import { OptionsSelect } from '@/shared/ui/OptionsSelect';
import { Empty, Result } from '@/components/ui/display';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import { AppButton as Button } from '@/shared/ui/AppButton';
import {
  EditOutlined,
  LeftOutlined,
  PlusOutlined,
} from '../shared/ui/materialIcons';
import axios from 'axios';
import { useNavigate, useParams } from 'react-router-dom';

import {
  getSurveyProject,
  getSurveys,
  SURVEYS_CHANGED_EVENT,
  updateSurveyProject,
  type SurveyListItem,
  type SurveyStatus,
  type SurveyProject,
  type SurveyProjectPayload,
} from '../shared/api/surveys.api';
import { useOrganization } from '../shared/hooks/organization.hooks';
import { useNotifications } from '../shared/context/notifications.context';
import { useBreadcrumbEntity } from '../shared/context/breadcrumb.context';
import { ProjectFormModal } from '../shared/ui/survey/ProjectFormModal';
import { ResearchList } from '../shared/ui/survey/ResearchList';
import { ResearchSearchField } from '../shared/ui/survey/ResearchSearchField';
import { ProjectSurveysSkeleton } from '../shared/ui/skeletons/PageSkeletons';

/** "all" is every survey of the project, archived ones included (they carry the «В архиве» status) */
type StatusFilter = 'all' | SurveyStatus;

const STATUS_FILTERS: StatusFilter[] = ['all', 'open', 'draft', 'closed', 'archived'];

const STATUS_FILTER_LABELS: Record<StatusFilter, string> = {
  all: 'Все',
  open: 'Принимают ответы',
  draft: 'Черновики',
  closed: 'Завершённые',
  archived: 'Архив',
};

type SortKey = 'updated' | 'name' | 'responses';

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'updated', label: 'Сначала новые' },
  { value: 'responses', label: 'По числу ответов' },
  { value: 'name', label: 'По названию' },
];

const matchesFilter = (survey: SurveyListItem, filter: StatusFilter): boolean =>
  filter === 'all' || survey.status === filter;

type ProjectState = 'loading' | 'ready' | 'missing' | 'error';
type SurveysResult = { key: string; surveys: SurveyListItem[]; failed: boolean };
const EMPTY_SURVEYS: SurveyListItem[] = [];

export const ProjectSurveysPage = () => {
  const { projectId = '' } = useParams<{ projectId: string }>();
  return <ProjectSurveys key={projectId} projectId={projectId} />;
};

const ProjectSurveys = ({ projectId }: { projectId: string }) => {
  const navigate = useNavigate();
  const { activeOrganization, canEdit } = useOrganization();
  const { notifySuccess } = useNotifications();
  const { setEntityTitle } = useBreadcrumbEntity();
  const organizationId = activeOrganization?.id ?? null;

  const [project, setProject] = useState<SurveyProject | null>(null);
  const [projectState, setProjectState] = useState<ProjectState>(projectId ? 'loading' : 'missing');
  const [projectRevision, setProjectRevision] = useState(0);
  const [renameOpen, setRenameOpen] = useState(false);

  const [surveysResult, setSurveysResult] = useState<SurveysResult>();
  const [surveysRevision, setSurveysRevision] = useState(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('updated');
  const [search, setSearch] = useState('');

  const surveysKey = `${organizationId}:${projectId}:${surveysRevision}`;
  const currentSurveys = surveysResult?.key === surveysKey ? surveysResult : undefined;
  const surveys = currentSurveys?.surveys ?? EMPTY_SURVEYS;
  const loading = !currentSurveys;
  const failed = currentSurveys?.failed ?? false;
  const refreshSurveys = useCallback(() => setSurveysRevision((revision) => revision + 1), []);

  useEffect(() => {
    if (!projectId) return;
    let active = true;
    getSurveyProject(projectId)
      .then((loaded) => {
        if (!active) return;
        setProject(loaded);
        setProjectState('ready');
      })
      .catch((err: unknown) => {
        if (!active) return;
        const code = axios.isAxiosError(err) ? err.response?.status : undefined;
        // 404 — no such project; 403 — it is not the user's organization
        setProjectState(code === 404 || code === 403 ? 'missing' : 'error');
      });
    return () => { active = false; };
  }, [projectId, projectRevision]);

  useEffect(() => {
    if (!projectId) return;
    const refreshProject = () => {
      refreshSurveys();
      void getSurveyProject(projectId)
        .then((updated) => setProject((current) => current?.id === updated.id ? updated : current))
        .catch(() => {});
    };
    window.addEventListener(SURVEYS_CHANGED_EVENT, refreshProject);
    return () => window.removeEventListener(SURVEYS_CHANGED_EVENT, refreshProject);
  }, [projectId, refreshSurveys]);

  useEffect(() => {
    setEntityTitle(project?.name ?? null);
  }, [project?.name, setEntityTitle]);

  // The project of another organization (the user switched it) is shown as not found
  const inActiveOrganization =
    !project || !organizationId || project.organization_id === organizationId;
  const ready = projectState === 'ready' && !!project && !!organizationId && inActiveOrganization;

  const counts = useMemo(() => {
    const result = {} as Record<StatusFilter, number>;
    STATUS_FILTERS.forEach((key) => {
      result[key] = surveys.filter((survey) => matchesFilter(survey, key)).length;
    });
    return result;
  }, [surveys]);

  const visibleSurveys = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const list = surveys
      .filter((survey) => matchesFilter(survey, statusFilter))
      .filter((survey) => !needle || survey.name.toLowerCase().includes(needle));
    return list.sort((a, b) => {
      if (sortKey === 'name') return a.name.localeCompare(b.name, 'ru');
      if (sortKey === 'responses') return b.responses_count - a.responses_count;
      return b.created_at.localeCompare(a.created_at);
    });
  }, [surveys, statusFilter, sortKey, search]);

  useEffect(() => {
    if (!ready || !organizationId || !projectId) return;
    let active = true;
    getSurveys(organizationId, { projectId, includeArchived: true }).then(
      (data) => { if (active) setSurveysResult({ key: surveysKey, surveys: data, failed: false }); },
      () => { if (active) setSurveysResult({ key: surveysKey, surveys: EMPTY_SURVEYS, failed: true }); },
    );
    return () => { active = false; };
  }, [ready, organizationId, projectId, surveysKey]);

  const handleRename = async (payload: SurveyProjectPayload) => {
    if (!project) return;
    const updated = await updateSurveyProject(project.id, payload);
    setProject(updated);
    setRenameOpen(false);
    notifySuccess('Проект сохранён');
  };

  const createSurvey = useCallback(
    () => navigate(`/surveys/new?project=${encodeURIComponent(projectId)}`),
    [navigate, projectId],
  );

  if (projectState === 'loading' || (projectState === 'ready' && !organizationId)) {
    return <ProjectSurveysSkeleton />;
  }

  if (projectState === 'error') {
    return (
      <div style={{ padding: 'var(--space-24px)' }}>
        <Alert
          type="error"
          showIcon
          message="Не удалось загрузить проект"
          action={
            <Button size="small" onClick={() => {
              setProjectState('loading');
              setProjectRevision((revision) => revision + 1);
            }}>
              Повторить
            </Button>
          }
        />
      </div>
    );
  }

  if (!ready || !project) {
    return (
      <Result
        status="404"
        title="Проект не найден"
        subTitle="Возможно, он был удалён."
        extra={
          <Button type="primary" onClick={() => navigate('/surveys/projects')}>
            К проектам
          </Button>
        }
      />
    );
  }

  const projectIsEmpty = !loading && !failed && surveys.length === 0;

  return (
    <div className="registry-page">
      <div className="registry-page__header">
        <Button
          type="text"
          size="small"
          className="-ml-2 mb-3 px-2 text-muted-foreground"
          icon={<LeftOutlined />}
          onClick={() => navigate('/surveys/projects')}
        >
          Вернуться к проектам
        </Button>
        <div className="registry-page__title-row project-page__title-row">
          <div className="project-page__heading">
            <div className="project-page__title-line">
              <h1 className="registry-page__title project-page__title">{project.name}</h1>
              {canEdit && (
                <Button
                  type="text"
                  size="small"
                  icon={<EditOutlined />}
                  title="Переименовать проект"
                  aria-label="Переименовать проект"
                  onClick={() => setRenameOpen(true)}
                />
              )}
            </div>
            {project.description && (
              <p className="project-page__description">{project.description}</p>
            )}
          </div>
          {canEdit && (
            <Button
              type="primary"
              className="registry-page__create-btn"
              data-tour="create-survey"
              onClick={createSurvey}
            >
              Новый тест
            </Button>
          )}
        </div>
      </div>

      <div className="registry-page__content">
        {projectIsEmpty ? (
          <AppCard className="registry-page__card">
            <Empty
              className="registry-page__empty"
              description={
                <div>
                  <div style={{ fontWeight: 500, color: 'var(--app-text)' }}>
                    В проекте пока нет опросов
                  </div>
                  <div>
                    {canEdit
                      ? 'Создайте первый опрос — он появится в этом проекте.'
                      : 'Опросы появятся здесь, когда их создадут редакторы команды.'}
                  </div>
                </div>
              }
            >
              {canEdit && (
                <Button type="primary" icon={<PlusOutlined />} onClick={createSurvey}>
                  Новый тест
                </Button>
              )}
            </Empty>
          </AppCard>
        ) : (
          <>
            <div className="project-page__toolbar">
              <ResearchSearchField value={search} onChange={setSearch} className="project-page__search" clearable />
              <OptionsSelect
                value={statusFilter}
                onChange={setStatusFilter}
                aria-label="Фильтр по статусу"
                className="project-page__select"
                options={STATUS_FILTERS.map((key) => ({
                  value: key,
                  label: `${STATUS_FILTER_LABELS[key]} (${counts[key]})`,
                }))}
              />
              <OptionsSelect
                value={sortKey}
                onChange={setSortKey}
                aria-label="Сортировка"
                className="project-page__select"
                options={SORT_OPTIONS}
              />
            </div>
            <ResearchList
              variant="rows"
              sourceTitle={project.name}
              surveys={visibleSurveys}
              loading={loading}
              failed={failed}
              onRetry={refreshSurveys}
            />
          </>
        )}
      </div>

      <ProjectFormModal
        open={renameOpen}
        project={project}
        onSubmit={handleRename}
        onClose={() => setRenameOpen(false)}
      />
    </div>
  );
};
