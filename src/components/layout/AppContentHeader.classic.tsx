// The production design (src/shared/config/design.ts): this screen as it was before the redesign (ace7f37).
// Shown while IS_CLASSIC; the new design uses the file without `.classic`. Delete together once the new one is the only one.
import { AppTooltip } from '@/shared/ui/AppTooltip';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { MenuUnfoldOutlined, ReadOutlined } from '@/shared/ui/materialIcons';
import { useAuth } from '../../shared/hooks/auth.hooks';
import { useTour } from '../tour/useTour';
import type { AppBreadcrumbItem } from './appBreadcrumbs';
import { AppBreadcrumbTrail } from './AppBreadcrumbTrail';
import { HeaderNotifications } from './HeaderNotifications';
import { HeaderProfileMenu } from './HeaderProfileMenu';
import { WhatsNew } from './WhatsNew';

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
  /** Standalone surveys service: the brand and the workspace switcher live in its side panel, the account stays here */
  standalone?: boolean;
  showMobileMenu?: boolean;
  onMobileMenuClick?: () => void;
}

export const AppContentHeaderClassic = ({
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
  showMobileMenu,
  onMobileMenuClick,
}: AppContentHeaderProps) => {
  const { start: startTour } = useTour();
  const { user } = useAuth();

  return (
  <header className={showMobileMenu && breadcrumbs?.length ? 'app-content-header app-content-header--breadcrumb-row' : 'app-content-header'} aria-label="Верхняя панель">
    <div className="app-content-header__main">
      <div className="app-content-header__left">
        {showMobileMenu && (
          <Button
            type="text"
            size="small"
            className="app-content-header__menu-btn"
            icon={<MenuUnfoldOutlined />}
            aria-label="Открыть боковую навигацию"
            onClick={onMobileMenuClick}
          />
        )}
        {!showMobileMenu && <AppBreadcrumbTrail items={breadcrumbs} />}
      </div>
      <div className="app-content-header__right">
        {standalone && <WhatsNew key={user?.id} userId={user?.id} className="sv-ui inline-flex h-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-xs font-medium text-foreground hover:bg-muted" />}
        {showNotifications && (
          <HeaderNotifications
            open={notificationsOpen}
            onOpenChange={onNotificationsOpenChange}
            closeProfile={() => onProfileOpenChange(false)}
          />
        )}
        <AppTooltip title="Пройти обучение">
          <Button
            type="text"
            icon={<ReadOutlined />}
            aria-label="Пройти обучение"
            onClick={() => void startTour()}
          />
        </AppTooltip>
      </div>
    </div>
    {showMobileMenu && <AppBreadcrumbTrail items={breadcrumbs} />}
    <HeaderProfileMenu
      open={profileOpen}
      onOpenChange={onProfileOpenChange}
      closeNotifications={() => onNotificationsOpenChange(false)}
      initials={initials}
      avatarUrl={avatarUrl}
      resolvedName={resolvedName}
      resolvedEmail={resolvedEmail}
      onCreateOrg={onCreateOrg}
      showCreateOrg={!standalone}
    />
  </header>
  );
};
