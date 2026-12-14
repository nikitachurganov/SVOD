import { ScrollArea } from 'radix-ui';
import { useAuth } from '../shared/hooks/auth.hooks';
import { useOrganization } from '../shared/hooks/organization.hooks';
import { useSurveyCatalog } from '../shared/hooks/useSurveyCatalog';
import { selectResearch } from '../shared/utils/surveyCatalog';
import { QuickTestTypes } from '../shared/ui/survey/TestTypePicker';
import { ResearchList } from '../shared/ui/survey/ResearchList';
import { SeeAllButton } from '../shared/ui/survey/SeeAllButton';
import { ProjectFolderSlider } from '../shared/ui/survey/ProjectFolderSlider';
import { ResourceCards } from '../shared/ui/survey/ResourceCards';
import { HomeBanner } from '../shared/ui/survey/HomeBanner';

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 12) return 'Доброе утро';
  if (hour >= 12 && hour < 17) return 'Добрый день';
  return 'Добрый вечер';
};

export const SurveyHomePage = () => {
  const { profile, user } = useAuth();
  const { activeOrganization, canEdit } = useOrganization();
  const catalog = useSurveyCatalog(activeOrganization?.id ?? null);
  // The whole team's studies: whose each one is shows the author's avatar in its row
  const recent = selectResearch(catalog.surveys, user?.id, { scope: 'team', query: '', project: '', status: 'all' }).slice(0, 5);
  const name = profile?.firstName?.trim();
  const greeting = getGreeting();
  return <ScrollArea.Root className="app-survey-home sv-ui" type="auto">
    <ScrollArea.Viewport className="app-survey-home__viewport" tabIndex={0} role="region" aria-label="Главная" disableImplicitContentElement>
      <ScrollArea.Content className="app-survey-home__content" style={{ display: 'flow-root' }}>
        <HomeBanner greeting={name ? `${greeting}, ${name}!` : greeting} />
        <div className="app-home-surface">
          <section className="app-home-card" aria-labelledby="app-recent-title">
            {canEdit && activeOrganization && (
              <div className="px-4 pt-6 md:px-10 md:pt-9">
                <QuickTestTypes />
              </div>
            )}
            <header className="app-dashboard-section-header"><h2 id="app-recent-title">Недавние тесты</h2></header>
            <ResearchList variant="rows" surveys={recent} loading={catalog.surveysLoading} failed={catalog.surveysFailed} onRetry={catalog.refresh} />
            {recent.length > 0 && <SeeAllButton to="/surveys/studies?scope=team" label="Посмотреть все тесты" />}
          </section>
          <section className="app-home-projects" aria-labelledby="app-projects-title"><ProjectFolderSlider projects={catalog.projects} loading={catalog.projectsLoading} failed={catalog.projectsFailed} onRetry={catalog.refresh} /></section>
          <section className="space-y-5" aria-labelledby="app-resources-title"><h2 id="app-resources-title" className="text-base font-bold text-foreground md:text-lg">Возможности платформы</h2><ResourceCards /></section>
        </div>
      </ScrollArea.Content>
    </ScrollArea.Viewport>
    <ScrollArea.Scrollbar className="app-survey-home__scrollbar" orientation="vertical">
      <ScrollArea.Thumb className="app-survey-home__thumb" />
    </ScrollArea.Scrollbar>
  </ScrollArea.Root>;
};
