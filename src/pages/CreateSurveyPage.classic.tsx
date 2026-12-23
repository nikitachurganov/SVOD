// The production design (src/shared/config/design.ts): this screen as it was before the redesign (ace7f37).
// Shown while IS_CLASSIC; the new design uses the file without `.classic`. Delete together once the new one is the only one.
import { useEffect, useState } from 'react';
import { Result } from '@/components/ui/display';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { createSurvey, getSurveyProject } from '../shared/api/surveys.api';
import { mapPagesToPayload } from '../shared/api/forms.api';
import { FormEditor } from '../shared/ui/form-builder/FormEditor';
import type { FormPageInstance } from '../shared/types/form-builder.types';
import type { MethodologyState } from '../shared/ui/form-builder/AiFormBuilderPanel';
import { useOrganization } from '../shared/hooks/organization.hooks';
import { useBreadcrumbEntity } from '../shared/context/breadcrumb.context';
import { createInitialSurveyPages } from '../shared/utils/welcomePage';
import { FormEditorSkeleton } from '../shared/ui/skeletons/PageSkeletons';

type ProjectCheck = 'none' | 'loading' | 'ok' | 'missing';

export const CreateSurveyPageClassic = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [initialDraft] = useState(() => {
    const value = location.state?.surveyBrief;
    return typeof value === 'string' ? value.slice(0, 2000) : undefined;
  });
  useEffect(() => {
    if (location.state?.surveyBrief) navigate(location.pathname + location.search, { replace: true, state: null });
  }, [location, navigate]);
  const { activeOrganization } = useOrganization();
  const { setEntityParent } = useBreadcrumbEntity();
  // /surveys/create?project=<id> — the survey is created inside that project
  const projectId = useSearchParams()[0].get('project');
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
        setEntityParent({ title: project.name, path: `/surveys/projects/${project.id}` });
        setChecked({ id: projectId, found: true });
      })
      .catch(() => {
        if (!cancelled) setChecked({ id: projectId, found: false });
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, setEntityParent]);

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
          <Button type="primary" onClick={() => navigate('/surveys')}>
            К проектам
          </Button>
        }
      />
    );
  }

  const backPath = projectId ? `/surveys/projects/${projectId}` : '/surveys';

  const handleSave = async (
    title: string,
    pages: FormPageInstance[],
    methodology?: MethodologyState,
    aiHistory?: import('../shared/ui/form-builder/AiFormBuilderPanel').ChatEntry[],
  ) => {
    const created = await createSurvey(
      activeOrganization.id,
      {
        name: title,
        creation_method: aiHistory?.some(entry => entry.generatedQuestions && entry.decision === 'applied') ? 'ai' : 'manual',
        pages: mapPagesToPayload(pages),
        methodology_meta: methodology?.meta ?? null,
      },
      projectId,
    );
    navigate(`/surveys/${created.id}`);
  };

  return (
    <FormEditor
      mode="survey"
      pageTitle="Новый опрос"
      initialPages={initialPages}
      initialAiDraft={initialDraft}
      initialAiOpen={Boolean(initialDraft)}
      saveButtonLabel="Сохранить"
      onSave={handleSave}
      onBack={() => navigate(backPath)}
    />
  );
};
