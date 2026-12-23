import type { Meta } from '@storybook/react-vite';
import { ResearchList } from '../src/shared/ui/survey/ResearchList';
import { ProjectFolderSlider } from '../src/shared/ui/survey/ProjectFolderSlider';
import { NewProjectFolder } from '../src/shared/ui/survey/NewProjectFolder';
import { ResearchSearchField } from '../src/shared/ui/survey/ResearchSearchField';
import { ResearchNavigation, SurveyStatusTag } from '../src/shared/ui/survey/ResearchNavigation';
import { surveyHeaderPreview } from '../src/shared/utils/researchNavigation';
import { ResourceCards } from '../src/shared/ui/survey/ResourceCards';
import { TemplateGallery } from '../src/shared/ui/survey/TemplateGallery';
import { SeeAllButton } from '../src/shared/ui/survey/SeeAllButton';
import { CreateResearchButton } from '../src/shared/ui/survey/CreateResearchButton';
import { CreateSurveyModal } from '../src/shared/ui/survey/CreateSurveyModal';
import { MoveSurveyModal } from '../src/shared/ui/survey/MoveSurveyModal';
import { ProjectFormModal } from '../src/shared/ui/survey/ProjectFormModal';
import { SurveyEmptyState } from '../src/shared/ui/survey/SurveyEmptyState';
import { ShareSurveyModal } from '../src/shared/ui/survey/ShareSurveyModal';
import { example } from './story';
import { useState } from 'react';
import { organization, project, survey } from './fixtures';
import { done, noop } from './callbacks';

export default { id: 'components-research', title: 'Components/Study Cards and Search' } satisfies Meta;

function SearchExample() {
  const [value, setValue] = useState('');
  return <ResearchSearchField value={value} onChange={setValue} />;
}

export const Studies = example('shared/ui/survey/ResearchList', () => <ResearchList surveys={[survey, { ...survey, id: 'draft-one', name: 'Пилотный тест', status: 'draft' }]} loading={false} failed={false} onRetry={noop} variant="rows" />, { figma: 'components-research--studies' });
export const LoadingResearch = example('shared/ui/survey/ResearchList', () => <ResearchList surveys={[]} loading failed={false} onRetry={noop} />);
export const ResearchError = example('shared/ui/survey/ResearchList', () => <ResearchList surveys={[]} loading={false} failed onRetry={noop} />);
export const EmptyResearch = example('shared/ui/survey/ResearchList', () => <ResearchList surveys={[]} loading={false} failed={false} onRetry={noop} />);
export const Projects = example(['shared/ui/survey/ProjectFolderSlider', 'shared/ui/survey/NewProjectFolder'], () => <ProjectFolderSlider projects={[project]} loading={false} failed={false} onRetry={noop} />, { figma: 'components-research--projects' });
export const NewFolder = example('shared/ui/survey/NewProjectFolder', () => <NewProjectFolder onClick={noop} />);
export const Search = example('shared/ui/survey/ResearchSearchField', () => <SearchExample />);
export const Navigation = example('shared/ui/survey/ResearchNavigation', () => <ResearchNavigation survey={surveyHeaderPreview(survey)} />, { route: '/surveys/study-one' });
export const Status = example('shared/ui/survey/ResearchNavigation', () => <div className="flex flex-wrap gap-3"><SurveyStatusTag survey={{ status: 'draft' }} /><SurveyStatusTag survey={{ status: 'open' }} /><SurveyStatusTag survey={{ status: 'closed' }} /><SurveyStatusTag survey={{ status: 'archived' }} /></div>);
export const Resources = example('shared/ui/survey/ResourceCards', () => <ResourceCards />, { figma: 'components-research--resources' });
export const Templates = example('shared/ui/survey/TemplateGallery', () => <TemplateGallery />, { figma: 'components-research--templates' });
export const SeeAll = example('shared/ui/survey/SeeAllButton', () => <SeeAllButton to="/surveys/studies" label="Все тесты" />, { figma: 'components-research--see-all' });
export const Create = example('shared/ui/survey/CreateResearchButton', () => <CreateResearchButton />);
export const CreateSurvey = example('shared/ui/survey/CreateSurveyModal', () => <CreateSurveyModal open organizationId={organization.id} projects={[project]} onContinue={noop} onClose={noop} />);
export const MoveSurvey = example('shared/ui/survey/MoveSurveyModal', () => <MoveSurveyModal open organizationId={organization.id} currentProjectId={project.id} surveyName={survey.name} onMove={done} onClose={noop} />);
export const NewProject = example('shared/ui/survey/ProjectFormModal', () => <ProjectFormModal open onSubmit={done} onClose={noop} />);
export const EditProject = example('shared/ui/survey/ProjectFormModal', () => <ProjectFormModal open project={project} onSubmit={done} onClose={noop} />);
export const EmptyState = example('shared/ui/survey/SurveyEmptyState', () => <SurveyEmptyState title="Здесь появятся тесты" />);
export const Share = example('shared/ui/survey/ShareSurveyModal', () => <ShareSurveyModal open onClose={noop} publicToken={survey.public_token} status={survey.status} />);
