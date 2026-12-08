import { useAuth } from '../shared/hooks/auth.hooks';
import { useOrganization } from '../shared/hooks/organization.hooks';
import { useSurveyCatalog } from '../shared/hooks/useSurveyCatalog';
import { selectResearch } from '../shared/utils/surveyCatalog';
import { CreateResearchButton } from '../shared/ui/survey/CreateResearchButton';
import { ResearchList } from '../shared/ui/survey/ResearchList';
import { SeeAllButton } from '../shared/ui/survey/SeeAllButton';
import { ProjectFolderSlider } from '../shared/ui/survey/ProjectFolderSlider';
import { TemplateGallery } from '../shared/ui/survey/TemplateGallery';
import { ResourceCards } from '../shared/ui/survey/ResourceCards';

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 12) return 'Доброе утро';
  if (hour >= 12 && hour < 17) return 'Добрый день';
  return 'Добрый вечер';
};

export const SurveyHomePage = () => {
  const { profile, user } = useAuth();
  const { activeOrganization } = useOrganization();
  const catalog = useSurveyCatalog(activeOrganization?.id ?? null);
  // The whole team's studies: whose each one is shows the author's avatar in its row
  const recent = selectResearch(catalog.surveys, user?.id, { scope: 'team', query: '', project: '', status: 'all' }).slice(0, 5);
  const name = profile?.firstName?.trim();
  const greeting = getGreeting();
  return <div className="app-survey-home sv-ui">
    <div className="app-home-banner"><div><h3>{name ? `${greeting}, ${name}!` : greeting}</h3></div></div>
    <div className="app-home-surface">
      <section className="app-home-card" aria-labelledby="app-recent-title">
        <header className="app-dashboard-section-header"><div className="app-home-title"><h2 id="app-recent-title">Недавние исследования</h2></div><div className="app-dashboard-actions"><CreateResearchButton /></div></header>
        <ResearchList variant="rows" surveys={recent} loading={catalog.surveysLoading} failed={catalog.surveysFailed} onRetry={catalog.refresh} />
        {recent.length > 0 && <SeeAllButton to="/surveys/studies?scope=team" label="Посмотреть все исследования" />}
      </section>
      <section className="app-home-projects" aria-labelledby="app-projects-title"><ProjectFolderSlider projects={catalog.projects} loading={catalog.projectsLoading} failed={catalog.projectsFailed} onRetry={catalog.refresh} /></section>
      <section className="space-y-5" aria-labelledby="app-templates-title"><h2 id="app-templates-title" className="text-base font-bold text-foreground md:text-lg">Шаблоны исследований</h2><TemplateGallery home /></section>
      <section className="space-y-5" aria-labelledby="app-resources-title"><h2 id="app-resources-title" className="text-base font-bold text-foreground md:text-lg">Возможности платформы</h2><ResourceCards /></section>
    </div>
  </div>;
};
