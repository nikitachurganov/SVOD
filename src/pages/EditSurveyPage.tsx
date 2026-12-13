import { AiButton } from '@/shared/ui/AiButton';
import { useEffect, useMemo, useState } from 'react';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import axios from 'axios';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { AppButton as Button } from '../shared/ui/AppButton';
import { ArrowLeftOutlined, EyeOutlined } from '../shared/ui/materialIcons';
import { IconDefaultButton } from '../shared/ui/IconDefaultButton';

import { getSurveyById, updateSurvey, type SurveyDetail } from '../shared/api/surveys.api';
import { mapPagesToPayload, pagesPayloadToInstances } from '../shared/api/forms.api';
import { FormEditor } from '../shared/ui/form-builder/FormEditor';
import type { FormPageInstance } from '../shared/types/form-builder.types';
import type { ChatEntry, MethodologyState } from '../shared/ui/form-builder/AiFormBuilderPanel';
import { useOrganization } from '../shared/hooks/organization.hooks';
import { ResearchNavigation, SurveyCardLoading, SurveyStatusTag } from '../shared/ui/survey/ResearchNavigation';
import { surveyHeaderPreview, type ResearchLocationState } from '../shared/utils/researchNavigation';
import { useAuth } from '../shared/hooks/auth.hooks';
import { useMediaQuery } from '../shared/hooks/useMediaQuery';
import { useBreadcrumbEntity } from '../shared/context/breadcrumb.context';
import { FormEditorSkeleton } from '../shared/ui/skeletons/PageSkeletons';

/** The editor's actions, inactive until it loads: the header row keeps its height and does not jump */
const EditorActionsPlaceholder = () => {
  const size = useMediaQuery('(max-width: 767px)') ? 'large' : 'middle';
  return (
    <>
      <span className="research-save-status">Сохранено</span>
      <IconDefaultButton size={size} icon={<EyeOutlined />} disabled />
      <AiButton size={size} disabled>ИИ-конструктор</AiButton>
      <Button size={size} type="primary" disabled>Сохранить</Button>
    </>
  );
};

/** The server refuses edits that would change the meaning of answers already collected */
const structureLockMessage = (err: unknown): string | null => {
  if (!axios.isAxiosError(err) || err.response?.status !== 409) return null;
  const detail = err.response.data?.detail as { code?: string; problems?: string[] } | undefined;
  if (detail?.code !== 'survey_structure_locked') return null;
  const problems = (detail.problems ?? []).join('; ');
  return `По опросу уже есть ответы, поэтому так менять форму нельзя: ${problems}. Верните удалённые вопросы и варианты или создайте новый опрос.`;
};

export const EditSurveyPage = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const state = useLocation().state as ResearchLocationState | null;
  const preview = state?.surveyPreview;
  const { activeOrganization } = useOrganization();
  const organizationId = activeOrganization?.id;
  const { user } = useAuth();
  const userId = user?.id;
  const { setEntityTitle, setEntityParent } = useBreadcrumbEntity();

  const [survey, setSurvey] = useState<SurveyDetail | null>(null);
  const [fetchedId, setFetchedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loading = Boolean(id) && fetchedId !== id;

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    getSurveyById(id)
      .then((data) => {
        if (cancelled) return;
        setSurvey(data);
        setError(null);
        setFetchedId(id);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const status = axios.isAxiosError(err) ? err.response?.status : undefined;
        setError(
          status === 403 || status === 404
            ? 'Опрос недоступен: он удалён или принадлежит другому аккаунту.'
            : err instanceof Error
              ? err.message
              : 'Не удалось загрузить опрос',
        );
        setFetchedId(id);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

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

  const initialPages = useMemo<FormPageInstance[]>(
    () => (survey?.pages ? pagesPayloadToInstances(survey.pages) : []),
    [survey],
  );
  const initialMethodology = useMemo<MethodologyState>(
    () => ({
      meta: survey?.methodology_meta ?? null,
      summary: survey?.methodology_summary ?? null,
    }),
    [survey],
  );
  const initialAiEntries = useMemo<ChatEntry[]>(() => {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(`survey-preparation:${userId}:${organizationId}:${id}`) ?? '[]');
      return Array.isArray(saved) ? saved.filter((entry): entry is ChatEntry => entry && typeof entry.id === 'string' && ['user', 'assistant'].includes(entry.role) && typeof entry.content === 'string') : [];
    } catch { return []; }
  }, [userId, organizationId, id]);

  if (loading) {
    // The survey page hands over what it knows, so the header of the card stays while only the content below loads
    return preview && preview.id === id
      ? <SurveyCardLoading
          survey={preview}
          view="form"
          actions={<EditorActionsPlaceholder />}
          backButton={<Button type="text" className="survey-page__back-link" icon={<ArrowLeftOutlined />} aria-label="Вернуться к опросу" title="Вернуться к опросу" onClick={() => navigate(`/surveys/${id}/form`, { state })} />}
        />
      : <FormEditorSkeleton />;
  }

  if (error || !survey || !id) {
    return (
      <div style={{ padding: 24 }}>
        <Alert type="error" showIcon message={error ?? 'Опрос не найден'} />
      </div>
    );
  }
  if (survey.organization_id !== organizationId) return <Alert type="warning" showIcon message="Тест находится в другом пространстве. Выберите нужную команду в шапке." />;

  const handleSave = async (
    title: string,
    pages: FormPageInstance[],
    methodology?: MethodologyState,
  ) => {
    try {
      await updateSurvey(id, {
        name: title,
        description: survey.description,
        pages: mapPagesToPayload(pages),
        methodology_meta: methodology?.meta ?? survey.methodology_meta,
        anonymous: survey.anonymous,
        closes_at: survey.closes_at,
      });
    } catch (err) {
      throw new Error(structureLockMessage(err) ?? (err instanceof Error ? err.message : 'Не удалось сохранить опрос.'));
    }
    // The survey page draws its header from this while it loads, with the name just saved
    navigate(`/surveys/${id}/form`, { state: { ...state, surveyPreview: surveyHeaderPreview(survey, title.trim() || survey.name) } });
  };

  return (
    <FormEditor
      key={survey.id}
      mode="survey"
      pageTitle="Редактирование опроса"
      saveButtonLabel="Сохранить"
      initialTitle={survey.name}
      initialPages={initialPages}
      initialMethodology={initialMethodology}
      initialAiEntries={initialAiEntries}
      aiHistoryStorageKey={`survey-preparation:${userId}:${organizationId}:${id}`}
      headerContent={<ResearchNavigation survey={survey} />}
      titleBadge={<SurveyStatusTag survey={survey} className={`survey-page__status survey-page__status--${survey.status}`} />}
      onSave={handleSave}
      onBack={() => navigate(`/surveys/${id}/form`, { state: { ...state, surveyPreview: surveyHeaderPreview(survey) } })}
    />
  );
};
