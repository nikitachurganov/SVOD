import { useEffect, useState } from 'react';
import { Result } from 'antd';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { createSurvey, getSurveyProject } from '../shared/api/surveys.api';
import { mapPagesToPayload } from '../shared/api/forms.api';
import { FormEditor } from '../shared/ui/form-builder/FormEditor';
import type { FormPageInstance } from '../shared/types/form-builder.types';
import type { ChatEntry, MethodologyState } from '../shared/ui/form-builder/AiFormBuilderPanel';
import { createSurveyAiGreeting } from '../shared/ui/form-builder/aiChatHistory';
import { useAuth } from '../shared/hooks/auth.hooks';
import { useOrganization } from '../shared/hooks/organization.hooks';
import { useBreadcrumbEntity } from '../shared/context/breadcrumb.context';
import { createInitialSurveyPages } from '../shared/utils/welcomePage';
import { FormEditorSkeleton } from '../shared/ui/skeletons/PageSkeletons';
import { ResearchDraftNavigation, SurveyStatusTag } from '../shared/ui/survey/ResearchNavigation';

type ProjectCheck = 'none' | 'loading' | 'ok' | 'missing';

export const CreateSurveyPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [initialDraft] = useState(() => {
    const value = location.state?.surveyBrief;
    return typeof value === 'string' ? value.slice(0, 2000) : undefined;
  });
  // The request typed on the home page is read once: a reload must not send it to the AI again
  const [initialPrompt] = useState(() => {
    const value = (location.state as { initialPrompt?: unknown } | null)?.initialPrompt;
    return typeof value === 'string' ? value.slice(0, 4000) : undefined;
  });
  const { activeOrganization } = useOrganization();
  const { user } = useAuth();
  const { setEntityParent } = useBreadcrumbEntity();
  // /surveys/create?project=<id> — the survey is created inside that project
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('project');
  const manual = searchParams.get('mode') === 'manual';
  const organizationId = activeOrganization?.id;
  const [initialAiEntries] = useState<ChatEntry[]>(() => (manual ? [] : [createSurveyAiGreeting()]));

  useEffect(() => {
    if (location.state) navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
    // Chats of the old start screen were kept for the whole tab; they are not needed any more
    try {
      Object.keys(sessionStorage).filter((key) => key.startsWith('survey-creation:')).forEach((key) => sessionStorage.removeItem(key));
    } catch { /* Nothing to clean up without storage. */ }
  }, [location.state, location.pathname, location.search, navigate]);

  const [checked, setChecked] = useState<{ id: string; found: boolean } | null>(null);
  const [initialPages] = useState(createInitialSurveyPages);
  const check: ProjectCheck = !projectId
    ? 'none'
    : checked?.id !== projectId
      ? 'loading'
      : checked.found
        ? 'ok'
        : 'missing';

  useEffect(() => {
    if (!projectId) {
      setEntityParent(null);
      return;
    }
    let cancelled = false;
    getSurveyProject(projectId)
      .then((project) => {
        if (cancelled) return;
        if (project.organization_id !== organizationId) { setChecked({ id: projectId, found: false }); return; }
        setEntityParent({ title: project.name, path: `/surveys/projects/${project.id}` });
        setChecked({ id: projectId, found: true });
      })
      .catch(() => {
        if (!cancelled) setChecked({ id: projectId, found: false });
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, organizationId, setEntityParent]);

  if (!activeOrganization) {
    return (
      <div style={{ padding: 24 }}>
        <Alert
          type="info"
          showIcon
          message="Пространство ещё загружается. Повторите через мгновение."
        />
      </div>
    );
  }

  if (check === 'loading') {
    return <FormEditorSkeleton />;
  }

  if (check === 'missing') {
    return (
      <Result
        status="404"
        title="Проект не найден"
        subTitle="Опрос нельзя создать в проекте, которого нет или к которому нет доступа."
        extra={
          <Button type="primary" onClick={() => navigate('/surveys/projects')}>
            К проектам
          </Button>
        }
      />
    );
  }

  const backPath = projectId ? `/surveys/projects/${projectId}` : '/surveys/projects';

  const handleSave = async (
    title: string,
    pages: FormPageInstance[],
    methodology?: MethodologyState,
    aiHistory?: ChatEntry[],
  ) => {
    const created = await createSurvey(
      activeOrganization.id,
      {
        name: title,
        pages: mapPagesToPayload(pages),
        methodology_meta: methodology?.meta ?? null,
      },
      projectId,
    );
    // The chat goes on in the editor of the saved survey
    if (aiHistory?.some((entry) => !entry.local)) {
      try { sessionStorage.setItem(`survey-preparation:${user?.id}:${activeOrganization.id}:${created.id}`, JSON.stringify(aiHistory)); } catch { /* The survey is saved; only the chat is not kept. */ }
    }
    navigate(`/surveys/${created.id}`);
  };

  return (
    <FormEditor
      mode="survey"
      pageTitle="Новый опрос"
      initialPages={initialPages}
      headerContent={<ResearchDraftNavigation />}
      titleBadge={<SurveyStatusTag survey={{ status: 'draft' }} className="survey-page__status survey-page__status--draft" />}
      initialAiEntries={initialAiEntries}
      initialAiOpen={!manual}
      initialAiPrompt={manual ? undefined : initialPrompt}
      initialAiDraft={manual ? undefined : initialDraft}
      saveButtonLabel="Сохранить"
      onSave={handleSave}
      onBack={() => navigate(backPath)}
    />
  );
};
