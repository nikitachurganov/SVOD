import { Button as UiButton } from '@/components/ui/button';
import { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { SettingFilled } from '@ant-design/icons';
import {
  CircleArrowUp, PanelLeft, PanelLeftClose, Search, Settings,
} from 'lucide-react';
import { useOrganization } from '../../shared/hooks/organization.hooks';
import { useAuth } from '../../shared/hooks/auth.hooks';
import { SurveySearchDialog } from './SurveySearchDialog';
import { SidebarLimits } from './SidebarLimits';
import { TeamMenuItems } from './TeamMenuItems';
import { useTeamSwitch } from './useTeamSwitch';
import { AccountMenuTrigger } from './AccountMenuTrigger';
import { SECTIONS } from './sections';
import { Menu } from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import logoUrl from '../../assets/logo.svg';
import logoDarkUrl from '../../assets/logo-dark.svg';
import markUrl from '../../assets/FAV icon.svg';

/** Tablet and desktop: the panel stands next to the page. A phone has the bottom bar instead (MobileNav). */
interface Props {
  onNavigate: (path: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onCreateOrg: () => void;
}

const rowBase = 'flex h-10 items-center rounded-lg text-xs font-medium transition-colors cursor-pointer';
const rowIdle = 'text-foreground/80 hover:bg-black/5 dark:hover:bg-white/10';

/** Icons and badges share one 20px slot, so every icon sits on the same vertical axis */
const Slot = ({ children }: { children: React.ReactNode }) => <div className="flex w-5 shrink-0 items-center justify-center">{children}</div>;

export function SidebarNavItem({ label, active, collapsed, icon, ...linkProps }: Omit<React.ComponentProps<typeof Link>, 'children' | 'className'> & {
  label: string;
  active: boolean;
  collapsed: boolean;
  icon: React.ReactNode;
}) {
  return (
    <Link {...linkProps} aria-label={label} aria-current={active ? 'page' : undefined}
      className={cn(rowBase, 'gap-2.5 px-2.5', active ? 'font-semibold text-[#fc8507]' : rowIdle, collapsed && 'w-10')}>
      <Slot>{icon}</Slot>
      {!collapsed && <span className="truncate">{label}</span>}
    </Link>
  );
}

export const SurveysSidebar = ({ onNavigate, isCollapsed: collapsed, onToggleCollapse, onCreateOrg }: Props) => {
  const { organizations, activeOrganization } = useOrganization();
  const selectTeam = useTeamSwitch();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [searchOpen, setSearchOpen] = useState(false);
  const [teamOpen, setTeamOpen] = useState(false);
  const searchTrigger = useRef<HTMLButtonElement>(null);
  const teamName = activeOrganization?.name.trim() || 'Команда';
  const isOwner = activeOrganization?.owner_user_id === user?.id;
  const settingsActive = pathname.startsWith('/settings');
  const links = [
    ...SECTIONS.map(({ label, path, Icon, ActiveIcon, isActive }) => {
      const active = isActive(pathname);
      return { label, path, Icon: active ? ActiveIcon : Icon, active, divider: path === '/participants' };
    }),
    { label: 'Настройки', path: '/settings', Icon: settingsActive ? SettingFilled : Settings, active: settingsActive, divider: false },
  ];
  const openLink = (event: React.MouseEvent, path: string) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    onNavigate(path);
  };
  const withTip = (label: string, node: React.ReactElement) => collapsed
    ? <Tooltip><TooltipTrigger asChild>{node}</TooltipTrigger><TooltipContent side="right" sideOffset={8}>{label}</TooltipContent></Tooltip>
    : node;

  return <TooltipProvider>
    <aside className={`app-sidebar surveys-sidebar app-dashboard-sidebar sv-ui sv-sidebar${collapsed ? ' research-sidebar--collapsed' : ''}`} aria-label="Боковая навигация">
      <div className="flex h-full w-full select-none flex-col justify-between overflow-x-hidden bg-sidebar text-sidebar-foreground">
        <div className="flex flex-col gap-2.5">
          {/* Brand row: 40px high in both states, so nothing below moves when the panel folds. Folded, it is
              one button: the mark, which turns into the unfold icon under the pointer (a touch screen has no
              pointer to hover with, so it shows the icon right away). */}
          <div className="flex h-10 items-center justify-between gap-1.5">
            {collapsed ? <Tooltip><TooltipTrigger asChild>
              <UiButton variant="ghost" size="icon-sm" type="button" onClick={onToggleCollapse} aria-label="Развернуть навигацию" className="group/expand text-muted-foreground">
                <img src={markUrl} alt="" className="h-6 w-6 group-hover/expand:hidden group-focus-visible/expand:hidden pointer-coarse:hidden" />
                <PanelLeft className="hidden h-4 w-4 group-hover/expand:block group-focus-visible/expand:block pointer-coarse:block" />
              </UiButton>
            </TooltipTrigger><TooltipContent side="right" sideOffset={8}>Развернуть навигацию</TooltipContent></Tooltip> : <>
              <Link to="/surveys" aria-label="СВОД — на главную" onClick={(event) => openLink(event, '/surveys')} className="flex h-10 items-center rounded-xl px-2.5">
                <img src={logoUrl} alt="" className="h-[22px] w-auto dark:hidden" />
                <img src={logoDarkUrl} alt="" className="hidden h-[22px] w-auto dark:block" />
              </Link>
              <Tooltip><TooltipTrigger asChild>
                <UiButton variant="ghost" size="icon-sm" type="button" onClick={onToggleCollapse} aria-label="Свернуть навигацию" className="text-muted-foreground"><PanelLeftClose className="h-3.5 w-3.5" /></UiButton>
              </TooltipTrigger><TooltipContent side="right" sideOffset={4}>Свернуть навигацию</TooltipContent></Tooltip>
            </>}
          </div>

          <div className={cn('rounded-lg bg-background', collapsed && 'w-9')}>
            {withTip('Поиск', <UiButton
              variant="ghost"
              size={collapsed ? 'icon-sm' : 'sm'}
              ref={searchTrigger}
              type="button"
              aria-label="Поиск в команде"
              title="Поиск в команде"
              data-field-background="white"
              onClick={() => setSearchOpen(true)}
              className={cn('w-full justify-start bg-[var(--field-background)] hover:bg-[var(--field-background-hover)]', collapsed && 'w-9 justify-center')}
            >
              <Slot><Search className="h-4 w-4 text-muted-foreground" /></Slot>
              {!collapsed && <span className="flex-1 truncate text-left text-muted-foreground">Поиск</span>}
            </UiButton>)}
          </div>

          <nav className="flex flex-col gap-1 pt-1" aria-label="Основные разделы">
            {links.map(({ label, path, Icon, active, divider }) => <div key={path}>{divider && <div className="mx-1 mb-2 mt-1 h-px bg-border/70" aria-hidden="true" />}{withTip(label,
              <SidebarNavItem to={path} label={label} active={active} collapsed={collapsed}
                onClick={(event) => openLink(event, path)} icon={<Icon className="h-4 w-4 text-base" aria-hidden="true" />} />,
            )}</div>)}
          </nav>
        </div>

        <div className="flex flex-col">
          {isOwner && <div className="pb-2.5">{withTip('Обновить план',
            <UiButton asChild variant="ghost" size={collapsed ? 'icon-sm' : 'sm'} className={cn(!collapsed && 'w-full justify-start')}>
              <Link to="/settings?tab=plans" aria-label="Обновить план">
                <CircleArrowUp aria-hidden="true" />
                {!collapsed && <span className="truncate">Обновить план</span>}
              </Link>
            </UiButton>,
          )}</div>}
          {/* A fixed width keeps the card from rewrapping while the column widens */}
          <SidebarLimits collapsed={collapsed} className={cn('mb-2.5', !collapsed && 'w-60')} />

          <div className="pt-2.5">
            <div className={cn('workspace-switcher', collapsed && 'w-9')}>
              <Menu
                open={teamOpen}
                onOpenChange={setTeamOpen}
                trigger={<AccountMenuTrigger name={teamName} compact={collapsed} aria-label="Рабочее пространство" title="Переключить команду" />}
                side="right"
                sideOffset={12}
                className="w-72"
              >
                <TeamMenuItems organizations={organizations} activeId={activeOrganization?.id} selectTeam={selectTeam} onCreateOrg={onCreateOrg} />
              </Menu>
            </div>
          </div>
        </div>
      </div>
    </aside>
    {searchOpen && <SurveySearchDialog key={activeOrganization?.id ?? 'none'} organizationId={activeOrganization?.id ?? null} onClose={() => { setSearchOpen(false); requestAnimationFrame(() => searchTrigger.current?.focus()); }} />}
  </TooltipProvider>;
};
