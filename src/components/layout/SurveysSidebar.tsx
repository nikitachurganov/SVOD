import { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowLeftRight, CircleArrowUp, PanelLeft, PanelLeftClose, Search, Settings,
} from 'lucide-react';
import { useOrganization } from '../../shared/hooks/organization.hooks';
import { useAuth } from '../../shared/hooks/auth.hooks';
import { SurveySearchDialog } from './SurveySearchDialog';
import { SidebarLimits } from './SidebarLimits';
import { TeamMenuItems } from './TeamMenuItems';
import { SECTIONS } from './sections';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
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

const rowBase = 'flex h-10 items-center rounded-xl text-xs font-medium transition-colors cursor-pointer';
const rowIdle = 'text-foreground/80 hover:bg-black/5 dark:hover:bg-white/10';

/** Icons and badges share one 20px slot, so every icon sits on the same vertical axis */
const Slot = ({ children }: { children: React.ReactNode }) => <div className="flex w-5 shrink-0 items-center justify-center">{children}</div>;

export const SurveysSidebar = ({ onNavigate, isCollapsed: collapsed, onToggleCollapse, onCreateOrg }: Props) => {
  const { activeOrganization } = useOrganization();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [searchOpen, setSearchOpen] = useState(false);
  const [teamOpen, setTeamOpen] = useState(false);
  const searchTrigger = useRef<HTMLButtonElement>(null);
  const teamName = activeOrganization?.name ?? 'Команда';
  const teamLetter = teamName.trim().charAt(0).toUpperCase() || 'К';
  const isOwner = activeOrganization?.owner_user_id === user?.id;
  const links = [
    ...SECTIONS.map(({ label, path, Icon, isActive }) => ({ label, path, Icon, active: isActive(pathname), divider: path === '/participants' })),
    { label: 'Настройки', path: '/settings', Icon: Settings, active: pathname.startsWith('/settings'), divider: false },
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
              <button type="button" onClick={onToggleCollapse} aria-label="Развернуть навигацию" className="group/expand flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-fill-hover">
                <img src={markUrl} alt="" className="h-6 w-6 group-hover/expand:hidden group-focus-visible/expand:hidden pointer-coarse:hidden" />
                <PanelLeft className="hidden h-4 w-4 group-hover/expand:block group-focus-visible/expand:block pointer-coarse:block" />
              </button>
            </TooltipTrigger><TooltipContent side="right" sideOffset={8}>Развернуть навигацию</TooltipContent></Tooltip> : <>
              <Link to="/surveys" aria-label="СВОД — на главную" onClick={(event) => openLink(event, '/surveys')} className="flex h-10 items-center rounded-xl px-2.5">
                <img src={logoUrl} alt="" className="h-[22px] w-auto dark:hidden" />
                <img src={logoDarkUrl} alt="" className="hidden h-[22px] w-auto dark:block" />
              </Link>
              <Tooltip><TooltipTrigger asChild>
                <button type="button" onClick={onToggleCollapse} aria-label="Свернуть навигацию" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-fill text-muted-foreground transition-colors hover:bg-fill-hover"><PanelLeftClose className="h-3.5 w-3.5" /></button>
              </TooltipTrigger><TooltipContent side="right" sideOffset={4}>Свернуть навигацию</TooltipContent></Tooltip>
            </>}
          </div>

          {withTip('Поиск', <button ref={searchTrigger} type="button" aria-label="Поиск в команде" title="Поиск в команде" onClick={() => setSearchOpen(true)} className={cn(rowBase, 'w-full gap-2.5 bg-fill px-2.5 text-foreground/70 hover:bg-fill-hover', collapsed && 'w-10')}>
            <Slot><Search className="h-4 w-4 text-muted-foreground" /></Slot>
            {!collapsed && <span className="flex-1 truncate text-left text-muted-foreground">Поиск</span>}
          </button>)}

          <nav className="flex flex-col gap-1 pt-1" aria-label="Основные разделы">
            {links.map(({ label, path, Icon, active, divider }) => <div key={path}>{divider && <div className="mx-1 mb-2 mt-1 h-px bg-border/70" aria-hidden="true" />}{withTip(label, <Link to={path} aria-label={label} aria-current={active ? 'page' : undefined} onClick={(event) => openLink(event, path)} className={cn(rowBase, 'gap-2.5 px-2.5', active ? 'font-semibold text-[#fc8507]' : rowIdle, collapsed && 'w-10')}>
              <Slot><Icon className="h-4 w-4" /></Slot>
              {!collapsed && <span className="truncate">{label}</span>}
            </Link>)}</div>)}
          </nav>
        </div>

        <div className="flex flex-col">
          {/* A fixed width keeps the card from rewrapping while the column widens */}
          {!collapsed && <SidebarLimits className="w-60 pb-2.5" />}
          {isOwner && <div className="pb-2.5">{withTip('Обновить план', <Link to="/settings?tab=plans" aria-label="Обновить план" className={cn(rowBase, 'w-full gap-2.5 px-2.5', rowIdle, collapsed && 'w-10')}>
            <Slot><CircleArrowUp className="h-4 w-4" /></Slot>
            {!collapsed && <span className="truncate">Обновить план</span>}
          </Link>)}</div>}

          <div className="flex flex-col gap-2 border-t border-border/70 pt-2.5">
            <div className="workspace-switcher">
              <DropdownMenu open={teamOpen} onOpenChange={setTeamOpen}>
                <DropdownMenuTrigger asChild>
                  <button type="button" aria-label="Рабочее пространство" title="Переключить команду" className={cn(rowBase, 'w-full gap-2.5 bg-fill px-2.5 text-sm hover:bg-fill-hover', collapsed && 'w-10')}>
                    <Slot><span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#fc8507] text-xs font-bold text-white shadow-xs">{teamLetter}</span></Slot>
                    {!collapsed && <><span className="min-w-0 flex-1 truncate text-left font-semibold tracking-tight text-foreground">{teamName}</span><Slot><ArrowLeftRight className="h-3.5 w-3.5 text-muted-foreground" /></Slot></>}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="right" align="end" sideOffset={12} className="z-[1100] w-72 rounded-2xl p-1.5 text-card-foreground shadow-xl">
                  <TeamMenuItems onCreateOrg={onCreateOrg} />
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </div>
    </aside>
    {searchOpen && <SurveySearchDialog key={activeOrganization?.id ?? 'none'} organizationId={activeOrganization?.id ?? null} onClose={() => { setSearchOpen(false); requestAnimationFrame(() => searchTrigger.current?.focus()); }} />}
  </TooltipProvider>;
};
