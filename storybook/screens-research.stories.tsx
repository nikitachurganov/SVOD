import type { Meta } from '@storybook/react-vite';
import { SurveyHomePage } from '../src/pages/SurveyHomePage';
import { SurveysPage } from '../src/pages/SurveysPage';
import { SurveysPageClassic } from '../src/pages/SurveysPage.classic';
import { SurveyStudiesPage } from '../src/pages/SurveyStudiesPage';
import { SurveyProjectsPage } from '../src/pages/SurveyProjectsPage';
import { ProjectSurveysPage } from '../src/pages/ProjectSurveysPage';
import { NewTestPage } from '../src/pages/NewTestPage';
import { SurveyTemplatesPage } from '../src/pages/SurveyTemplatesPage';
import { SurveyResourcePage } from '../src/pages/SurveyResourcePage';
import { SurveyExamplesPage } from '../src/pages/SurveyExamplesPage';
import { SurveyExamplePage } from '../src/pages/SurveyExamplePage';
import { SurveyTestingResultsPage } from '../src/pages/SurveyTestingResultsPage';
import { CreateSurveyPage } from '../src/pages/CreateSurveyPage';
import { CreateSurveyPageClassic } from '../src/pages/CreateSurveyPage.classic';
import { EditSurveyPage } from '../src/pages/EditSurveyPage';
import { EditSurveyPageClassic } from '../src/pages/EditSurveyPage.classic';
import { SurveyViewPage } from '../src/pages/SurveyViewPage';
import { SurveyViewPageClassic } from '../src/pages/SurveyViewPage.classic';
import { PublicSurveyPage } from '../src/pages/PublicSurveyPage';
import { DemoDraftEntryPage } from '../src/pages/DemoDraftPage';
import { SurveyFromDemoPage } from '../src/pages/DemoDraftPage';
import { example } from './story';

export default { id: 'screens-research', title: 'Screens/Studies', parameters: { layout: 'fullscreen' } } satisfies Meta;

export const Home = example('pages/SurveyHomePage', () => (
  <div className="app-surveys-shell app-surveys-shell--home h-dvh">
    <div className="app-shell-content h-full"><SurveyHomePage /></div>
  </div>
), { route: '/surveys', figma: 'screens-research--home' });
export const AllSurveys = example('pages/SurveysPage', () => <SurveysPage />, { route: '/surveys' });
export const ClassicHome = example('pages/SurveysPage.classic', () => <SurveysPageClassic />, { route: '/surveys', classic: true });
export const Studies = example('pages/SurveyStudiesPage', () => (
  <div className="app-surveys-shell h-dvh">
    <div className="app-shell-content h-full"><SurveyStudiesPage /></div>
  </div>
), { route: '/surveys/studies' });
export const Projects = example('pages/SurveyProjectsPage', () => <SurveyProjectsPage />, { route: '/surveys/projects', figma: 'screens-research--projects' });
export const Project = example('pages/ProjectSurveysPage', () => <ProjectSurveysPage />, { route: '/surveys/projects/project-one', routePattern: '/surveys/projects/:projectId', figma: 'screens-research--project' });
export const NewTest = example('pages/NewTestPage', () => <NewTestPage />, { route: '/surveys/new' });
export const Templates = example('pages/SurveyTemplatesPage', () => <SurveyTemplatesPage />, { route: '/surveys/new/survey' });
export const Resources = example('pages/SurveyResourcePage', () => <SurveyResourcePage />, { route: '/surveys/resources/first-survey', routePattern: '/surveys/resources/:slug' });
export const Examples = example('pages/SurveyExamplesPage', () => <SurveyExamplesPage />, { route: '/surveys/examples' });
export const ExampleDetail = example('pages/SurveyExamplePage', () => <SurveyExamplePage />, { route: '/surveys/examples/nps-delivery', routePattern: '/surveys/examples/:slug' });
export const TestingResults = example('pages/SurveyTestingResultsPage', () => <SurveyTestingResultsPage />, { route: '/testing-results' });
export const Create = example('pages/CreateSurveyPage', () => <CreateSurveyPage />, { route: '/surveys/create', figma: 'screens-research--create' });
export const CreateManual = example('pages/CreateSurveyPage', () => <CreateSurveyPage />, { route: '/surveys/create?mode=manual' });
export const ClassicCreate = example('pages/CreateSurveyPage.classic', () => <CreateSurveyPageClassic />, { route: '/surveys/create', classic: true });
export const Edit = example('pages/EditSurveyPage', () => <EditSurveyPage />, { route: '/surveys/study-one/edit', routePattern: '/surveys/:id/edit' });
export const ClassicEdit = example('pages/EditSurveyPage.classic', () => <EditSurveyPageClassic />, { route: '/surveys/study-one/edit', routePattern: '/surveys/:id/edit', classic: true });
export const Detail = example('pages/SurveyViewPage', () => <SurveyViewPage />, { route: '/surveys/study-one', routePattern: '/surveys/:id/*', figma: 'screens-research--detail' });
export const ClassicDetail = example('pages/SurveyViewPage.classic', () => <SurveyViewPageClassic />, { route: '/surveys/study-one', routePattern: '/surveys/:id/*', classic: true });
export const Analytics = example('pages/SurveyViewPage', () => <SurveyViewPage />, { route: '/surveys/study-one/results/overview', routePattern: '/surveys/:id/*' });
export const PublicForm = example('pages/PublicSurveyPage', () => <PublicSurveyPage />, { route: '/survey/fixture-token', routePattern: '/survey/:token', guest: true });
export const DemoEntry = example('pages/DemoDraftPage', () => <DemoDraftEntryPage />, { route: '/demo/fixture-token', routePattern: '/demo/:token', guest: true });
export const FromDemo = example('pages/DemoDraftPage', () => <SurveyFromDemoPage />, { route: '/surveys/from-demo/fixture-token', routePattern: '/surveys/from-demo/:token' });
