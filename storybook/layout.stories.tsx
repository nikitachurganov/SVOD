import type { Meta } from '@storybook/react-vite';
import { AppContentHeader } from '../src/components/layout/AppContentHeader';
import { getBreadcrumbsForPath } from '../src/components/layout/appBreadcrumbs';
import { AppContentHeaderClassic } from '../src/components/layout/AppContentHeader.classic';
import { SurveysSidebar } from '../src/components/layout/SurveysSidebar';
import { SurveysSidebarClassic } from '../src/components/layout/SurveysSidebar.classic';
import { MobileNav } from '../src/components/layout/MobileNav';
import { WorkspaceUnavailableState } from '../src/components/layout/WorkspaceUnavailableState';
import { CreateOrganizationModal } from '../src/components/layout/CreateOrganizationModal';
import { SurveySearchDialog } from '../src/components/layout/SurveySearchDialog';
import { WorkspaceSwitcher } from '../src/components/layout/WorkspaceSwitcher';
import { TeamSheet } from '../src/components/layout/TeamSheet';
import { AccountControls } from '../src/components/layout/AccountControls';
import { AccountMenuTrigger } from '../src/components/layout/AccountMenuTrigger';
import { WhatsNew } from '../src/components/layout/WhatsNew';
import { HeaderProfileMenu } from '../src/components/layout/HeaderProfileMenu';
import { HeaderNotifications } from '../src/components/layout/HeaderNotifications';
import { example } from './story';
import { organization } from './fixtures';
import { AppButton } from '../src/shared/ui/AppButton';
import { noop } from './callbacks';

const account = { initials: 'АО', resolvedName: 'Анна Орлова', resolvedEmail: 'anna@example.invalid' };
const headerProps = {
  ...account,
  breadcrumbs: getBreadcrumbsForPath({ pathname: '/surveys/demo/results/overview', search: '', state: null }, 'Опыт доставки'),
  notificationsOpen: false, onNotificationsOpenChange: noop, profileOpen: false, onProfileOpenChange: noop, onCreateOrg: noop,
};

export default { id: 'components-layout', title: 'Components/Navigation' } satisfies Meta;

export const Header = example(['components/layout/AppContentHeader', 'components/layout/AppBreadcrumbTrail', 'components/layout/HeaderNotifications', 'components/layout/HeaderProfileMenu', 'components/layout/AccountControls', 'components/layout/HeaderSearch', 'components/layout/ProfileBlock', 'components/layout/WhatsNew'], () => <AppContentHeader {...headerProps} />);
export const HomeHeader = example('components/layout/AppContentHeader', () => (
  <AppContentHeader {...headerProps} standalone breadcrumbs={getBreadcrumbsForPath({ pathname: '/surveys', search: '', state: null })} />
), { route: '/surveys' });
export const MobileHomeHeader = example('components/layout/AppContentHeader', () => (
  <div className="app-surveys-shell relative h-24"><AppContentHeader {...headerProps} standalone showBrand breadcrumbs={null} /></div>
), { route: '/surveys' });
export const MobilePageHeader = example('components/layout/AppContentHeader', () => (
  <div className="app-surveys-shell relative h-32"><AppContentHeader {...headerProps} standalone showBrand breadcrumbs={getBreadcrumbsForPath({ pathname: '/surveys/new', search: '', state: null })} /></div>
), { route: '/surveys/new' });
export const NewScreensHeader = example('components/layout/AppContentHeader', () => (
  <AppContentHeader {...headerProps} standalone breadcrumbs={getBreadcrumbsForPath({ pathname: '/surveys/new/screens', search: '', state: null })} />
), { route: '/surveys/new/screens' });
export const ProjectScreensHeader = example('components/layout/AppContentHeader', () => (
  <AppContentHeader {...headerProps} standalone breadcrumbs={getBreadcrumbsForPath({ pathname: '/surveys/new/screens', search: '?project=demo', state: null })} />
), { route: '/surveys/new/screens?project=demo' });
export const ProfileHeader = example('components/layout/AppContentHeader', () => (
  <AppContentHeader {...headerProps} standalone breadcrumbs={getBreadcrumbsForPath(
    { pathname: '/profile', search: '?tab=subscription', state: null },
    null, null, false, { title: 'Тарифы', path: '/settings?tab=plans' },
  )} />
), { route: '/profile?tab=subscription' });
export const ClassicHeader = example('components/layout/AppContentHeader.classic', () => <AppContentHeaderClassic {...headerProps} />, { classic: true });
export const Sidebar = example(['components/layout/SurveysSidebar', 'components/layout/SidebarLimits', 'components/layout/SidebarPlanCard', 'components/layout/WorkspaceSwitcher', 'components/layout/FilledIcons', 'components/layout/TeamMenuItems'], () => <div className="h-[640px] w-72"><SurveysSidebar onNavigate={noop} isCollapsed={false} onToggleCollapse={noop} onCreateOrg={noop} /></div>, { figma: 'components-layout--sidebar' });
export const CollapsedSidebar = example('components/layout/SurveysSidebar', () => <div className="h-[640px] w-20"><SurveysSidebar onNavigate={noop} isCollapsed onToggleCollapse={noop} onCreateOrg={noop} /></div>, { figma: 'components-layout--collapsed-sidebar' });
export const ClassicSidebar = example('components/layout/SurveysSidebar.classic', () => <div className="h-[640px] w-72"><SurveysSidebarClassic selectedKey="surveys" isDesktop isMobileOpen={false} onNavigate={noop} onCreateTeam={noop} /></div>, { classic: true });
export const MobileNavigation = example('components/layout/MobileNav', () => <MobileNav onNavigate={noop} onCreateOrg={noop} />);
export const WorkspaceUnavailable = example('components/layout/WorkspaceUnavailableState', () => <WorkspaceUnavailableState onRetry={noop} />);
export const CreateWorkspace = example('components/layout/CreateOrganizationModal', () => <CreateOrganizationModal open onClose={noop} />);
export const Search = example('components/layout/SurveySearchDialog', () => <SurveySearchDialog organizationId={organization.id} onClose={noop} />);
export const WorkspaceMenu = example('components/layout/WorkspaceSwitcher', () => <WorkspaceSwitcher onCreateTeam={noop} />);
export const TeamPanel = example('components/layout/TeamSheet', () => <TeamSheet open onOpenChange={noop} onCreateOrg={noop}><AppButton>Команда</AppButton></TeamSheet>);
export const Account = example(['components/layout/AccountControls', 'components/layout/AccountMenuTrigger'], () => <AccountControls withSettings />, { figma: 'components-layout--account' });
export const AccountTriggers = example(['components/layout/AccountMenuTrigger', 'shared/ui/UserAvatar'], () => (
  <div className="sv-ui grid max-w-sm gap-4">
    <div className="flex items-center gap-3">
      <div className="w-60"><AccountMenuTrigger name="Моя команда" /></div>
      <AccountMenuTrigger name="Моя команда" compact aria-label="Рабочее пространство" />
    </div>
    <div className="flex items-center gap-3">
      <AccountMenuTrigger name="Анна Орлова" variant="ghost" />
      <AccountMenuTrigger name="Анна Орлова" variant="ghost" compact aria-label="Открыть меню профиля" />
    </div>
  </div>
), { figma: 'components-layout--account-triggers' });
export const ReleaseNotes = example('components/layout/WhatsNew', () => <WhatsNew />);
export const ProfileMenu = example(['components/layout/HeaderProfileMenu', 'components/layout/ProfileBlock'], () => <HeaderProfileMenu open onOpenChange={noop} closeNotifications={noop} {...account} onCreateOrg={noop} />);
export const Notifications = example(['components/layout/HeaderNotifications', 'components/layout/NotificationsBell', 'components/organization/NotificationsPanel'], () => <HeaderNotifications open onOpenChange={noop} closeProfile={noop} />);
