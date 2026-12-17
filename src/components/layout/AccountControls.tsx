import { isSupportView } from '@/shared/lib/diagnosticAccess';
import { Button as UiButton } from '@/components/ui/button';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CircleArrowUp, ClipboardList, LogOut, Monitor, Moon, Settings, ShieldCheck, Sun, User } from 'lucide-react';
import { useAuth } from '../../shared/hooks/auth.hooks';
import { useThemeMode, type ThemePreference } from '../../shared/context/theme.context';
import { useMediaQuery } from '../../shared/hooks/useMediaQuery';
import { buildDisplayName } from '../../shared/utils/userName';
import { UserAvatar } from '../../shared/ui/UserAvatar';
import { useTour } from '../tour/useTour';
import { NotificationsBell } from './NotificationsBell';
import { AccountMenuTrigger } from './AccountMenuTrigger';
import { ProfileMenuLabel, ProfileMenuTheme } from './ProfileBlock';
import { WhatsNew } from './WhatsNew';
import { sheetRowClass, sheetSeparatorClass } from './menuStyles';
import { BottomSheetContent } from '@/components/ui/bottom-sheet';
import { Dialog, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Menu, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

const buttonBase = 'shrink-0';

const THEMES: { value: ThemePreference; label: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Светлая', Icon: Sun },
  { value: 'system', label: 'Авто', Icon: Monitor },
  { value: 'dark', label: 'Тёмная', Icon: Moon },
];
/** The chosen part of the theme switch */
const themeOnClass = 'bg-white text-foreground dark:bg-white/[.18] dark:text-white';

/** Notifications and the account menu: the top right corner of the header. On a phone the menu is a bottom sheet */
export const AccountControls = ({ withSettings = false }: {
  /** A phone has no sidebar: the account menu leads to the settings */
  withSettings?: boolean;
}) => {
  const { profile, user, signOut } = useAuth();
  const { themePreference, setThemePreference } = useThemeMode();
  const { start } = useTour();
  const navigate = useNavigate();
  const isPhone = useMediaQuery('(max-width: 767px)');
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const name = profile ? buildDisplayName({ firstName: profile.firstName, lastName: profile.lastName, middleName: profile.middleName }) || 'Пользователь' : 'Пользователь';
  const email = profile?.email ?? user?.email ?? '';
  // No background at rest: it appears under the pointer and while the button's menu is open
  const tone = 'text-foreground/80';

  // One list for the menu and the sheet; the administrator's pages stand apart
  const links = [
    { label: 'Профиль', Icon: User, onSelect: () => navigate('/profile') },
    ...(withSettings ? [{ label: 'Настройки', Icon: Settings, onSelect: () => navigate('/settings') }] : []),
    { label: 'Тарифы', Icon: CircleArrowUp, onSelect: () => navigate('/settings?tab=plans') },
    ...(!isSupportView ? [{ label: 'Пройти обучение', Icon: ClipboardList, onSelect: () => void start() }] : []),
  ];
  const adminLinks = profile?.role === 'admin' ? [{ label: 'Админка', Icon: ShieldCheck, onSelect: () => navigate('/admin') }] : [];

  const trigger = (
    <AccountMenuTrigger
      variant="ghost"
      name={name}
      compact={isPhone}
      avatarColor={profile?.avatarColor}
      picture={profile?.avatarUrl}
      aria-label={menuOpen ? 'Закрыть меню профиля' : 'Открыть меню профиля'}
    />
  );

  const closeSheet = () => { setMenuOpen(false); return true; };
  const sheetRow = ({ label, Icon, onSelect }: (typeof links)[number]) => (
    <UiButton variant="ghost" size="sm" key={label} type="button" className={sheetRowClass} onClick={() => { closeSheet(); onSelect(); }}>
      {label}<Icon className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </UiButton>
  );

  const sheet = <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
    <DialogTrigger asChild>{trigger}</DialogTrigger>
    <BottomSheetContent close={closeSheet}>
      <div className="flex shrink-0 items-center gap-3 px-2 pb-1">
        <UserAvatar name={name} color={profile?.avatarColor} picture={profile?.avatarUrl} className="size-10 text-base" />
        <div className="min-w-0">
          <DialogTitle className="truncate text-base font-semibold">{name}</DialogTitle>
          <div className="truncate text-xs text-muted-foreground">{email}</div>
        </div>
      </div>
      {/* The line under the person runs from edge to edge of the sheet, past its 16px padding */}
      <div className={cn(sheetSeparatorClass, '-mx-4')} aria-hidden="true" />
      <div className="flex shrink-0 flex-col gap-1">{links.map(sheetRow)}</div>
      {adminLinks.length > 0 && <>
        <div className={sheetSeparatorClass} aria-hidden="true" />
        {adminLinks.map(sheetRow)}
      </>}
      <div className={sheetSeparatorClass} aria-hidden="true" />
      <div role="group" aria-label="Тема оформления" className="grid shrink-0 grid-cols-3 rounded-xl bg-[#f0f2f4] p-1 dark:bg-white/[.07]">
        {THEMES.map(({ value, label, Icon }) => <UiButton variant="ghost" size="icon-sm" key={value} type="button" aria-pressed={themePreference === value} aria-label={`${label} тема`} onClick={() => setThemePreference(value)} className={cn('w-full', themePreference === value ? themeOnClass : 'text-foreground/60')}>
          <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
        </UiButton>)}
      </div>
      <UiButton variant="ghost" size="sm" type="button" className={cn(sheetRowClass, 'text-red-500')} onClick={() => { closeSheet(); void signOut(); }}>
        Выйти<LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
      </UiButton>
    </BottomSheetContent>
  </Dialog>;

  const menu = <Menu trigger={trigger} open={menuOpen} onOpenChange={setMenuOpen}>
    <ProfileMenuLabel name={name} email={email} />
    {links.map(({ label, Icon, onSelect }) => <DropdownMenuItem key={label} icon={Icon} onSelect={onSelect}>{label}</DropdownMenuItem>)}
    {adminLinks.length > 0 && <DropdownMenuSeparator />}
    {adminLinks.map(({ label, Icon, onSelect }) => <DropdownMenuItem key={label} icon={Icon} onSelect={onSelect}>{label}</DropdownMenuItem>)}
    <DropdownMenuSeparator />
    <ProfileMenuTheme />
    <DropdownMenuItem variant="destructive" icon={LogOut} onSelect={() => void signOut()}>Выйти</DropdownMenuItem>
  </Menu>;

  return <TooltipProvider>
    <div className="sv-ui flex items-center gap-2">
      <WhatsNew key={user?.id} userId={user?.id} className={cn(buttonBase, tone)} />
      {!isSupportView && <NotificationsBell open={notificationsOpen} onOpenChange={setNotificationsOpen} className={cn(buttonBase, tone)} />}
      {isPhone ? sheet : menu}
    </div>
  </TooltipProvider>;
};
