import { Breadcrumb, Tooltip } from 'antd';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { ReadOutlined } from '../../shared/ui/materialIcons';
import { Link, useLocation } from 'react-router-dom';
import { CreateResearchButton } from '../../shared/ui/survey/CreateResearchButton';
import { IS_CLASSIC } from '../../shared/config/design';
import logoUrl from '../../assets/logo.svg';
import { useOrganization } from '../../shared/hooks/organization.hooks';
import { useTour } from '../tour/useTour';
import type { AppBreadcrumbItem } from './appBreadcrumbs';
import { HeaderNotifications } from './HeaderNotifications';
import { HeaderProfileMenu } from './HeaderProfileMenu';
import { AccountControls } from './AccountControls';
import { HeaderSearch } from './HeaderSearch';
import { FLOATING_BAR } from './floatingBar';
import { usePageScrolled } from './usePageScrolled';
import { cn } from '@/lib/utils';

interface AppContentHeaderProps {
  breadcrumbs: AppBreadcrumbItem[] | null;
  notificationsOpen: boolean;
  onNotificationsOpenChange: (open: boolean) => void;
  profileOpen: boolean;
  onProfileOpenChange: (open: boolean) => void;
  initials: string;
  avatarUrl?: string | null;
  resolvedName: string;
  resolvedEmail: string;
  onCreateOrg: () => void;
  /** Invitations to a team and decisions on join requests */
  showNotifications?: boolean;
  /** Standalone surveys: the workspace lives in the sidebar, notifications and the account here. */
  standalone?: boolean;
  /** A phone: the logo and the search stand in the header, the settings in the account menu */
  showBrand?: boolean;
}

export const AppContentHeader = ({
  breadcrumbs,
  notificationsOpen,
  onNotificationsOpenChange,
  profileOpen,
  onProfileOpenChange,
  initials,
  avatarUrl,
  resolvedName,
  resolvedEmail,
  onCreateOrg,
  showNotifications = true,
  standalone = false,
  showBrand = false,
}: AppContentHeaderProps) => {
  const { start: startTour } = useTour();
  const { pathname } = useLocation();
  const { canEdit, activeOrganization } = useOrganization();
  const docked = usePageScrolled(showBrand);

  return (
  <header
    // On a phone the header floats over the page, as tall and as round as the bottom bar; the pages
    // leave room under it (survey-home.css). Once the page is scrolled it docks to the top edge.
    className={cn('app-content-header', standalone && 'research-header', showBrand && cn(
      'absolute inset-x-3 top-[calc(12px+env(safe-area-inset-top))] z-20 box-border h-14 border-0 transition-all duration-200 motion-reduce:transition-none',
      FLOATING_BAR,
      docked && 'inset-x-0 top-0 h-[calc(56px+env(safe-area-inset-top))] rounded-none pt-[env(safe-area-inset-top)] shadow-[0_1px_10px_rgba(0,0,0,0.05)]',
    ))}
    data-docked={docked || undefined}
    aria-label="Верхняя панель"
  >
    <div className="app-content-header__main">
      <div className="app-content-header__left">
        {showBrand && <>
          <Link className="research-header__brand" to="/surveys" aria-label="СВОД — на главную"><img src={logoUrl} alt="СВОД" /></Link>
          <HeaderSearch />
        </>}
        {breadcrumbs && breadcrumbs.length > 0 ? (
          <Breadcrumb
            className="app-content-header__breadcrumb"
            items={breadcrumbs.map((item, index) => ({
              title: item.path ? (
                <Link to={item.path}>{item.title}</Link>
              ) : (
                item.title
              ),
              key: `${item.title}-${index}`,
            }))}
          />
        ) : null}
      </div>
      <div className="app-content-header__right">
        {IS_CLASSIC && standalone && canEdit && activeOrganization && /^\/surveys\/(?!studies(?:\/|$)|projects(?:\/|$)|templates(?:\/|$)|resources(?:\/|$)|create(?:\/|$)|from-demo(?:\/|$))[^/]+/.test(pathname) && <CreateResearchButton />}
        {showNotifications && !standalone && (
          <HeaderNotifications
            open={notificationsOpen}
            onOpenChange={onNotificationsOpenChange}
            closeProfile={() => onProfileOpenChange(false)}
          />
        )}
        {!standalone && <Tooltip title="Пройти обучение">
          <Button
            type="text"
            icon={<ReadOutlined />}
            aria-label="Пройти обучение"
            onClick={() => void startTour()}
          />
        </Tooltip>}
        {standalone && <AccountControls withSettings={showBrand} />}
      </div>
    </div>
    {!standalone && <HeaderProfileMenu
      open={profileOpen}
      onOpenChange={onProfileOpenChange}
      closeNotifications={() => onNotificationsOpenChange(false)}
      initials={initials}
      avatarUrl={avatarUrl}
      resolvedName={resolvedName}
      resolvedEmail={resolvedEmail}
      onCreateOrg={onCreateOrg}
      showCreateOrg={!standalone}
    />}
  </header>
  );
};
