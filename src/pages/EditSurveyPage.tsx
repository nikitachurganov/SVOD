import { useEffect, useMemo, useState } from 'react';
import { Alert } from 'antd';
import axios from 'axios';
import { useNavigate, useParams } from 'react-router-dom';

import { getSurveyById, updateSurvey, type SurveyDetail } from '../shared/api/surveys.api';
import { mapPagesToPayload, pagesPayloadToInstances } from '../shared/api/forms.api';
import { FormEditor } from '../shared/ui/form-builder/FormEditor';
import type { FormPageInstance } from '../shared/types/form-builder.types';
import type { ChatEntry, MethodologyState } from '../shared/ui/form-builder/AiFormBuilderPanel';
import { useOrganization } from '../shared/hooks/organization.hooks';
import { ResearchNavigation, SurveyStatusTag } from '../shared/ui/survey/ResearchNavigation';
import { useAuth } from '../shared/hooks/auth.hooks';
import { useBreadcrumbEntity } from '../shared/context/breadcrumb.context';
import { FormEditorSkeleton } from '../shared/ui/skeletons/PageSkeletons';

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

  useEffect(() => {
    setEntityTitle(survey?.name ?? null);
  }, [survey?.name, setEntityTitle]);

  const projectId = survey?.project_id;
  const projectName = survey?.project_name;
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
    return <FormEditorSkeleton />;
  }

  if (error || !survey || !id) {
    return (
      <div style={{ padding: 24 }}>
        <Alert type="error" showIcon message={error ?? 'Опрос не найден'} />
      </div>
    );
  }
  if (survey.organization_id !== organizationId) return <Alert type="warning" showIcon message="Исследование находится в другом пространстве. Выберите нужную команду в шапке." />;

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
    navigate(`/surveys/${id}/form`);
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
      titleBadge={<SurveyStatusTag survey={survey} />}
      onSave={handleSave}
      onBack={() => navigate(`/surveys/${id}/form`)}
    />
  );
};
