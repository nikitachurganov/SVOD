import { useMatch, useSearchParams } from 'react-router-dom';
import { useOrganization } from '@/shared/hooks/organization.hooks';
import { SurveyStartOptions } from '@/shared/ui/survey/SurveyStartOptions';

export const SurveyTemplatesPage = () => {
  const { canEdit } = useOrganization();
  const [params] = useSearchParams();
  const gallery = useMatch('/surveys/templates');
  return (
    <div className="app-dashboard-page sv-ui w-full overflow-y-auto [[data-design=classic]_&]:p-6">
      <div className="mx-auto max-w-5xl space-y-4">
        {canEdit && <h1 className="text-xl font-bold tracking-tight text-foreground">Новый опрос</h1>}
        <SurveyStartOptions projectId={params.get('project') || undefined} defaultShowGallery={Boolean(gallery)} />
      </div>
    </div>
  );
};
