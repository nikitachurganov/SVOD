import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronUp, CircleArrowUp, ClipboardList, LogOut, Monitor, Moon, Settings, ShieldCheck, Sun, User } from 'lucide-react';
import { useAuth } from '../../shared/hooks/auth.hooks';
import { useThemeMode, type ThemePreference } from '../../shared/context/theme.context';
import { useMediaQuery } from '../../shared/hooks/useMediaQuery';
import { buildDisplayName } from '../../shared/utils/userName';
import { UserAvatar } from '../../shared/ui/UserAvatar';
import { useTour } from '../tour/useTour';
import { NotificationsBell } from './NotificationsBell';
import { WhatsNew } from './WhatsNew';
import { menuCardClass, menuRowClass, sheetRowClass, sheetSeparatorClass } from './menuStyles';
import { BottomSheetContent } from '@/components/ui/bottom-sheet';
import { Dialog, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

const buttonBase = 'flex h-10 shrink-0 items-center justify-center rounded-xl text-xs font-medium transition-colors cursor-pointer';

const THEMES: { value: ThemePreference; label: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Светлая', Icon: Sun },
  { value: 'system', label: 'Авто', Icon: Monitor },
  { value: 'dark', label: 'Тёмная', Icon: Moon },
];
/** The chosen part of the theme switch */
const themeOnClass = 'bg-white text-foreground dark:bg-white/[.18] dark:text-white';

/** Dividers, rows and the theme switch share one width: the menu's 6px padding on both sides */
const separatorClass = 'mx-0 my-1.5';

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
  const tone = 'text-foreground/80 hover:bg-black/5 aria-expanded:bg-black/5 dark:hover:bg-white/10 dark:aria-expanded:bg-white/10';
  const Chevron = menuOpen ? ChevronUp : ChevronDown;

  // One list for the menu and the sheet; the administrator's pages stand apart
  const links = [
    { label: 'Профиль', Icon: User, onSelect: () => navigate('/profile') },
    ...(withSettings ? [{ label: 'Настройки', Icon: Settings, onSelect: () => navigate('/settings') }] : []),
    { label: 'Тарифы', Icon: CircleArrowUp, onSelect: () => navigate('/settings?tab=plans') },
    { label: 'Пройти обучение', Icon: ClipboardList, onSelect: () => void start() },
  ];
  const adminLinks = profile?.role === 'admin' ? [{ label: 'Админка', Icon: ShieldCheck, onSelect: () => navigate('/admin') }] : [];

  const trigger = <button type="button" aria-label={menuOpen ? 'Закрыть меню профиля' : 'Открыть меню профиля'} className={cn(buttonBase, 'gap-2 px-2', tone)}>
    <UserAvatar name={name} color={profile?.avatarColor} picture={profile?.avatarUrl} />
    <span className="hidden max-w-44 truncate md:block">{name}</span>
    <Chevron className="hidden h-3 w-3 shrink-0 opacity-70 md:block" />
  </button>;

  const closeSheet = () => { setMenuOpen(false); return true; };
  const sheetRow = ({ label, Icon, onSelect }: (typeof links)[number]) => (
    <button key={label} type="button" className={sheetRowClass} onClick={() => { closeSheet(); onSelect(); }}>
      {label}<Icon className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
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
        {THEMES.map(({ value, label, Icon }) => <button key={value} type="button" aria-pressed={themePreference === value} aria-label={`${label} тема`} onClick={() => setThemePreference(value)} className={cn('flex h-10 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent p-0', themePreference === value ? themeOnClass : 'text-foreground/60')}>
          <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
        </button>)}
      </div>
      <button type="button" className={cn(sheetRowClass, 'text-red-500')} onClick={() => { closeSheet(); void signOut(); }}>
        Выйти<LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
      </button>
    </BottomSheetContent>
  </Dialog>;

  const menu = <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
    <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
    <DropdownMenuContent side="bottom" align="end" sideOffset={8} className={cn('z-[1100]', menuCardClass)}>
      <div className="px-3 py-2"><div className="truncate text-xs font-semibold text-foreground">{name}</div><div className="truncate text-[11px] text-muted-foreground">{email}</div></div>
      <DropdownMenuSeparator className={separatorClass} />
      {links.map(({ label, Icon, onSelect }) => <DropdownMenuItem key={label} className={menuRowClass} onSelect={onSelect}>{label}<Icon className="h-4 w-4 text-muted-foreground" /></DropdownMenuItem>)}
      {adminLinks.length > 0 && <DropdownMenuSeparator className={separatorClass} />}
      {adminLinks.map(({ label, Icon, onSelect }) => <DropdownMenuItem key={label} className={menuRowClass} onSelect={onSelect}>{label}<Icon className="h-4 w-4 text-muted-foreground" /></DropdownMenuItem>)}
      <DropdownMenuSeparator className={separatorClass} />
      {/* Menu items, so the arrow keys reach them; choosing a theme keeps the menu open */}
      <div role="group" aria-label="Тема оформления" className="mb-1.5 grid grid-cols-3 rounded-lg bg-[#f0f2f4] p-1 dark:bg-white/[.07]">
        {THEMES.map(({ value, label, Icon }) => <DropdownMenuItem key={value} role="menuitemradio" aria-checked={themePreference === value} aria-label={`${label} тема`} title={`${label} тема`} onSelect={(event) => { event.preventDefault(); setThemePreference(value); }} className={cn('flex cursor-pointer items-center justify-center rounded-md px-1 py-1.5', themePreference === value ? 'bg-white text-foreground focus:bg-white hover:bg-white data-[highlighted]:bg-white dark:bg-white/[.18] dark:text-white dark:focus:bg-white/[.18] dark:hover:bg-white/[.18] dark:data-[highlighted]:bg-white/[.18]' : 'text-foreground/60')}>
          <Icon className="h-3.5 w-3.5 shrink-0" />
        </DropdownMenuItem>)}
      </div>
      <DropdownMenuItem variant="destructive" className={cn(menuRowClass, 'data-[variant=destructive]:text-red-500 data-[variant=destructive]:focus:text-red-500 data-[variant=destructive]:*:[svg]:text-red-500')} onSelect={() => void signOut()}>Выйти<LogOut className="h-4 w-4" /></DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;

  return <TooltipProvider>
    <div className="sv-ui flex items-center gap-2">
      <WhatsNew className={cn(buttonBase, tone)} />
      <NotificationsBell open={notificationsOpen} onOpenChange={setNotificationsOpen} className={cn(buttonBase, 'w-10', tone)} />
      {isPhone ? sheet : menu}
    </div>
  </TooltipProvider>;
};
