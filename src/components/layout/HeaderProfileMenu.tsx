import { Button as UiButton } from '@/components/ui/button';
import { Menu } from '@/components/ui/dropdown-menu';
import { HeaderProfileMenuContent, ProfileMenuLabel } from './ProfileBlock';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  closeNotifications: () => void;
  initials: string;
  /** Signed link to the profile photo; the initials are shown without it */
  avatarUrl?: string | null;
  resolvedName: string;
  resolvedEmail: string;
  onCreateOrg: () => void;
  showCreateOrg?: boolean;
}

export const HeaderProfileMenu = ({
  open,
  onOpenChange,
  closeNotifications,
  initials,
  avatarUrl,
  resolvedName,
  resolvedEmail,
  onCreateOrg,
  showCreateOrg = true,
}: Props) => {
  const handleOpenChange = (next: boolean) => {
    if (next) {
      closeNotifications();
    }
    onOpenChange(next);
  };

  return (
    <div className="app-profile-menu-wrap">
      <Menu open={open} onOpenChange={handleOpenChange} trigger={
          <UiButton variant="ghost" size="sm"
            type="button"
            className={`app-profile-trigger${open ? ' app-profile-trigger--open' : ''}`}
            aria-label={open ? 'Закрыть меню профиля' : 'Открыть меню профиля'}
          >
            <span className="app-profile-avatar" aria-hidden="true">
              {avatarUrl ? <img src={avatarUrl} alt="" /> : initials}
            </span>
            <span className="app-profile-text">
              <span className="app-profile-name">{resolvedName}</span>
              <span className="app-profile-email">{resolvedEmail}</span>
            </span>
          </UiButton>
      }>
        <ProfileMenuLabel name={resolvedName} email={resolvedEmail} />
        <HeaderProfileMenuContent onCreateOrg={onCreateOrg} showCreateOrg={showCreateOrg} />
      </Menu>
    </div>
  );
};
