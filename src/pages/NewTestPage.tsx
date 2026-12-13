import { useSearchParams } from 'react-router-dom';
import { TestTypePicker } from '@/shared/ui/survey/TestTypePicker';

export const NewTestPage = () => {
  const [params] = useSearchParams();
  const project = params.get('project');
  return (
    <div className="app-dashboard-page sv-ui w-full overflow-y-auto [[data-design=classic]_&]:p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <h1 className="text-xl font-bold tracking-tight text-foreground">Новый тест</h1>
        <TestTypePicker projectId={project || undefined} />
      </div>
    </div>
  );
};
