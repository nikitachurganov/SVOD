import { AiButton } from '@/shared/ui/AiButton';
import { useEffect, useMemo, useState } from 'react';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import axios from 'axios';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ContentBlock, ContentBlockHeader } from '@/components/ui/content-block';
import { SurveyBuilderHeader } from '../shared/ui/form-builder/SurveyBuilderHeader';

import { getSurveyById, updateSurvey, type SurveyDetail } from '../shared/api/surveys.api';
import { mapPagesToPayload, pagesPayloadToInstances } from '../shared/api/forms.api';
import { FormEditor } from '../shared/ui/form-builder/FormEditor';
import type { FormPageInstance } from '../shared/types/form-builder.types';
import type { ChatEntry, MethodologyState } from '../shared/ui/form-builder/AiFormBuilderPanel';
import { useOrganization } from '../shared/hooks/organization.hooks';
import { ResearchNavigation, SurveyStatusTag } from '../shared/ui/survey/ResearchNavigation';
import { surveyHeaderPreview, type ResearchLocationState } from '../shared/utils/researchNavigation';
import { useAuth } from '../shared/hooks/auth.hooks';
import { useMediaQuery } from '../shared/hooks/useMediaQuery';
import { useBreadcrumbEntity } from '../shared/context/breadcrumb.context';
import { Bone, FormEditorBodySkeleton, PageTabsSkeleton } from '../shared/ui/skeletons/PageSkeletons';

/** The server refuses edits that would change the meaning of answers already collected */
const structureLockMessage = (err: unknown): string | null => {
  if (!axios.isAxiosError(err) || err.response?.status !== 409) return null;
  const detail = err.response.data?.detail as { code?: string; problems?: string[] } | undefined;
  if (detail?.code !== 'survey_structure_locked') return null;
  const problems = (detail.problems ?? []).join('; ');
  return `Не удалось сохранить изменения. ${problems}. Восстановите прежний тип вопроса или удалённые варианты ответов.`;
};

export const EditSurveyPage = () => {
  const navigate = useNavigate();
  const compact = useMediaQuery('(max-width: 767px)');
  const narrow = useMediaQuery('(max-width: 1055px)');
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
  const known = survey ? surveyHeaderPreview(survey) : (preview?.id === id ? preview : null);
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
    return (
      <div className="survey-page research-workspace form-editor-layout" aria-busy="true">
        <ContentBlock className="app-form-editor flex-1">
          <div className="form-editor__header">
            <ContentBlockHeader className="survey-page__header px-0 pb-0">
              <SurveyBuilderHeader
                mode="edit"
                loading
                compact={compact}
                backLabel="Вернуться к опросу"
                onBack={() => navigate(`/surveys/${id}/form`, { state })}
                title={known?.name ?? ''}
                titleSkeleton={!known ? <Bone w={240} h={28} /> : undefined}
                badge={known && <SurveyStatusTag survey={known} className="survey-page__status" />}
                saveStatus={narrow || !known ? undefined : 'Сохранено'}
                aiAction={<AiButton size="small" aria-label="Спросить ИИ" disabled>{narrow ? null : 'Спросить ИИ'}</AiButton>}
              />
              <div className="survey-page__container">
                <div className="survey-page__tabs-row">
                  {known ? <ResearchNavigation survey={known} /> : <PageTabsSkeleton />}
                </div>
              </div>
            </ContentBlockHeader>
          </div>
          <FormEditorBodySkeleton />
        </ContentBlock>
      </div>
    );
  }

  if (error || !survey || !known || !id) {
    return (
      <div style={{ padding: 'var(--space-24px)' }}>
        <Alert type="error" showIcon message={error ?? 'Опрос не найден'} />
      </div>
    );
  }
  if (survey.organization_id !== organizationId) return <Alert type="warning" showIcon message="Тест находится в другом пространстве. Выберите нужную команду в шапке." />;

  const handleSave = async (
    title: string,
    pages: FormPageInstance[],
    methodology?: MethodologyState,
    aiHistory?: import('../shared/ui/form-builder/AiFormBuilderPanel').ChatEntry[],
  ) => {
    let updated: SurveyDetail;
    try {
      updated = await updateSurvey(id, {
        name: title,
        description: survey.description,
        creation_method: aiHistory?.some(entry => entry.generatedQuestions && entry.decision === 'applied') ? 'ai' : 'manual',
        pages: mapPagesToPayload(pages),
        methodology_meta: methodology?.meta ?? survey.methodology_meta,
        anonymous: survey.anonymous,
        closes_at: survey.closes_at,
      });
    } catch (err) {
      throw new Error(structureLockMessage(err) ?? (err instanceof Error ? err.message : 'Не удалось сохранить опрос.'));
    }
    // The survey page draws its header from this while it loads, with the name just saved
    navigate(`/surveys/${id}/form`, { state: { ...state, surveyPreview: surveyHeaderPreview(updated) } });
  };

  return (
    <FormEditor
      key={survey.id}
      mode="survey"
      headerMode="edit"
      pageTitle="Редактирование опроса"
      saveButtonLabel="Сохранить"
      initialTitle={survey.name}
      description={survey.description}
      previewOrganizationId={survey.anonymous ? undefined : survey.organization_id}
      initialPages={initialPages}
      initialMethodology={initialMethodology}
      initialAiEntries={initialAiEntries}
      aiHistoryStorageKey={`survey-preparation:${userId}:${organizationId}:${id}`}
      headerContent={<ResearchNavigation survey={known} />}
      titleBadge={<SurveyStatusTag survey={survey} className={`survey-page__status survey-page__status--${survey.status}`} />}
      onSave={handleSave}
      onBack={() => navigate(`/surveys/${id}/form`, { state: { ...state, surveyPreview: known } })}
    />
  );
};
