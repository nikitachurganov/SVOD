import { CircleArrowUp, LogOut, Monitor, Moon, Plus, ShieldCheck, Sun, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DropdownMenuCheckboxItem, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { isSupportView } from '@/shared/lib/diagnosticAccess';
import { IS_CLASSIC, switchDesign } from '../../shared/config/design';
import { useAuth } from '../../shared/hooks/auth.hooks';
import { useThemeMode } from '../../shared/context/theme.context';

export const ProfileMenuLabel = ({ name, email }: { name: string; email: string }) => (
  <>
    <DropdownMenuLabel>
      <div className="truncate">{name}</div>
      <div className="truncate text-[11px] font-normal text-muted-foreground">{email}</div>
    </DropdownMenuLabel>
    <DropdownMenuSeparator />
  </>
);

const themes = [
  { value: 'light', label: 'Светлая', Icon: Sun },
  { value: 'system', label: 'Авто', Icon: Monitor },
  { value: 'dark', label: 'Тёмная', Icon: Moon },
] as const;

export const ProfileMenuTheme = () => {
  const { themePreference, setThemePreference } = useThemeMode();
  return (
    <div role="group" aria-label="Тема оформления" className="mb-1.5 grid grid-cols-3 rounded-lg bg-[#f0f2f4] p-1 dark:bg-white/[.07]">
      {themes.map(({ value, label, Icon }) => (
        <DropdownMenuItem
          key={value}
          role="menuitemradio"
          aria-checked={themePreference === value}
          aria-label={`${label} тема`}
          title={`${label} тема`}
          onSelect={(event) => {
            event.preventDefault();
            setThemePreference(value);
          }}
          className={cn('justify-center rounded-md px-1 py-1.5', themePreference === value
            ? 'bg-white text-foreground focus:bg-white hover:bg-white data-[highlighted]:bg-white dark:bg-white/[.18] dark:text-white dark:focus:bg-white/[.18] dark:hover:bg-white/[.18] dark:data-[highlighted]:bg-white/[.18]'
            : 'text-foreground/60')}
        >
          <Icon className="size-4" aria-hidden="true" />
        </DropdownMenuItem>
      ))}
    </div>
  );
};

interface HeaderProfileMenuContentProps {
  onCreateOrg: () => void;
  showCreateOrg: boolean;
}

export const HeaderProfileMenuContent = ({ onCreateOrg, showCreateOrg }: HeaderProfileMenuContentProps) => {
  const { signOut, profile } = useAuth();
  const navigate = useNavigate();
  const { themeMode, toggleTheme } = useThemeMode();

  return (
    <>
      <DropdownMenuItem icon={User} onSelect={() => navigate('/profile')}>Профиль</DropdownMenuItem>
      <DropdownMenuItem icon={CircleArrowUp} onSelect={() => navigate('/settings?tab=plans')}>Тарифы</DropdownMenuItem>
      {showCreateOrg && <DropdownMenuItem icon={Plus} onSelect={onCreateOrg}>Создать команду</DropdownMenuItem>}
      <DropdownMenuSeparator />
      {IS_CLASSIC ? (
        <DropdownMenuCheckboxItem checked={themeMode === 'dark'} onCheckedChange={toggleTheme} onSelect={(event) => event.preventDefault()}>
          Тёмная тема
        </DropdownMenuCheckboxItem>
      ) : <ProfileMenuTheme />}
      <DropdownMenuCheckboxItem disabled={isSupportView} checked={!IS_CLASSIC} onCheckedChange={(on) => switchDesign(on ? 'new' : 'classic')}>
        Новый дизайн
      </DropdownMenuCheckboxItem>
      <DropdownMenuSeparator />
      {profile?.role === 'admin' && <DropdownMenuItem icon={ShieldCheck} onSelect={() => navigate('/admin')}>Админка</DropdownMenuItem>}
      <DropdownMenuItem icon={LogOut} variant="destructive" onSelect={() => void signOut()}>Выйти из системы</DropdownMenuItem>
    </>
  );
};
