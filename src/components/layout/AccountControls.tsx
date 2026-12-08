import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronUp, CircleArrowUp, ClipboardList, LogOut, Monitor, Moon, Settings, ShieldCheck, Sun, User } from 'lucide-react';
import { useAuth } from '../../shared/hooks/auth.hooks';
import { useThemeMode, type ThemePreference } from '../../shared/context/theme.context';
import { buildDisplayName } from '../../shared/utils/userName';
import { UserAvatar } from '../../shared/ui/UserAvatar';
import { useTour } from '../tour/useTour';
import { NotificationsBell } from './NotificationsBell';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

/** The label on the left, its icon on the right */
const itemClass = 'flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-xs font-medium';
const buttonBase = 'flex h-10 shrink-0 items-center justify-center rounded-xl text-xs font-medium transition-colors cursor-pointer';

const THEMES: { value: ThemePreference; label: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Светлая', Icon: Sun },
  { value: 'system', label: 'Авто', Icon: Monitor },
  { value: 'dark', label: 'Тёмная', Icon: Moon },
];

/** Dividers, rows and the theme switch share one width: the menu's 6px padding on both sides */
const separatorClass = 'mx-0 my-1.5';

/** Notifications and the account menu: the top right corner of the header */
export const AccountControls = ({ withSettings = false }: {
  /** A phone has no sidebar: the account menu leads to the settings */
  withSettings?: boolean;
}) => {
  const { profile, user, signOut } = useAuth();
  const { themePreference, setThemePreference } = useThemeMode();
  const { start } = useTour();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const name = profile ? buildDisplayName({ firstName: profile.firstName, lastName: profile.lastName, middleName: profile.middleName }) || 'Пользователь' : 'Пользователь';
  // No background at rest: it appears under the pointer and while the button's menu is open
  const tone = 'text-foreground/80 hover:bg-black/5 aria-expanded:bg-black/5 dark:hover:bg-white/10 dark:aria-expanded:bg-white/10';
  const Chevron = menuOpen ? ChevronUp : ChevronDown;

  return <TooltipProvider>
    <div className="sv-ui flex items-center gap-2">
      <NotificationsBell open={notificationsOpen} onOpenChange={setNotificationsOpen} className={cn(buttonBase, 'w-10', tone)} />
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label={menuOpen ? 'Закрыть меню профиля' : 'Открыть меню профиля'} className={cn(buttonBase, 'gap-2 px-2', tone)}>
            <UserAvatar name={name} color={profile?.avatarColor} picture={profile?.avatarUrl} />
            <span className="hidden max-w-44 truncate md:block">{name}</span>
            <Chevron className="hidden h-3 w-3 shrink-0 opacity-70 md:block" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="bottom" align="end" sideOffset={8} className="z-[1100] w-60 rounded-2xl p-1.5 text-card-foreground shadow-xl">
          <div className="px-3 py-2"><div className="truncate text-xs font-semibold text-foreground">{name}</div><div className="truncate text-[11px] text-muted-foreground">{profile?.email ?? user?.email ?? ''}</div></div>
          <DropdownMenuSeparator className={separatorClass} />
          <DropdownMenuItem className={itemClass} onSelect={() => navigate('/profile')}>Профиль<User className="h-4 w-4 text-muted-foreground" /></DropdownMenuItem>
          {withSettings && <DropdownMenuItem className={itemClass} onSelect={() => navigate('/settings')}>Настройки<Settings className="h-4 w-4 text-muted-foreground" /></DropdownMenuItem>}
          <DropdownMenuItem className={itemClass} onSelect={() => navigate('/settings?tab=plans')}>Тарифы<CircleArrowUp className="h-4 w-4 text-muted-foreground" /></DropdownMenuItem>
          <DropdownMenuItem className={itemClass} onSelect={() => void start()}>Пройти обучение<ClipboardList className="h-4 w-4 text-muted-foreground" /></DropdownMenuItem>
          {profile?.role === 'admin' && <>
            <DropdownMenuSeparator className={separatorClass} />
            <DropdownMenuItem className={itemClass} onSelect={() => navigate('/admin')}>Админка<ShieldCheck className="h-4 w-4 text-muted-foreground" /></DropdownMenuItem>
          </>}
          <DropdownMenuSeparator className={separatorClass} />
          {/* Menu items, so the arrow keys reach them; choosing a theme keeps the menu open */}
          <div role="group" aria-label="Тема оформления" className="mb-1.5 grid grid-cols-3 rounded-lg bg-[#f0f2f4] p-1 dark:bg-white/[.07]">
            {THEMES.map(({ value, label, Icon }) => <DropdownMenuItem key={value} role="menuitemradio" aria-checked={themePreference === value} aria-label={`${label} тема`} title={`${label} тема`} onSelect={(event) => { event.preventDefault(); setThemePreference(value); }} className={cn('flex cursor-pointer items-center justify-center rounded-md px-1 py-1.5', themePreference === value ? 'bg-white text-foreground focus:bg-white hover:bg-white data-[highlighted]:bg-white dark:bg-white/[.18] dark:text-white dark:focus:bg-white/[.18] dark:hover:bg-white/[.18] dark:data-[highlighted]:bg-white/[.18]' : 'text-foreground/60')}>
              <Icon className="h-3.5 w-3.5 shrink-0" />
            </DropdownMenuItem>)}
          </div>
          <DropdownMenuItem variant="destructive" className={cn(itemClass, 'data-[variant=destructive]:text-red-500 data-[variant=destructive]:focus:text-red-500 data-[variant=destructive]:*:[svg]:text-red-500')} onSelect={() => void signOut()}>Выйти<LogOut className="h-4 w-4" /></DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  </TooltipProvider>;
};
