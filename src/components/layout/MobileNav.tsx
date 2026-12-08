import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useOrganization } from '../../shared/hooks/organization.hooks';
import { CreateResearchDialog } from '../../shared/ui/survey/CreateResearchDialog';
import { cn } from '@/lib/utils';
import { FLOATING_BAR } from './floatingBar';
import { SECTIONS } from './sections';
import { TeamSheet } from './TeamSheet';

/** Icons only: square buttons, each a full touch target */
const itemClass = 'flex h-11 w-11 shrink-0 cursor-pointer select-none items-center justify-center rounded-lg no-underline transition-colors';
const idleClass = 'text-foreground/70 hover:bg-black/5 dark:hover:bg-white/10';
const buttonClass = 'border-0 bg-transparent p-0';
/** Sets the two actions apart from the sections; the colour of the menus' dividers */
const Divider = () => <span className="my-2.5 w-px shrink-0 bg-black/10 dark:bg-white/10" aria-hidden="true" />;

interface Props {
  onNavigate: (path: string) => void;
  onCreateOrg: () => void;
}

/**
 * The phone's navigation, a bar floating over the page on the blurred surface of the menus: «новое
 * исследование», the main sections and the team switcher. The pages leave room under it (survey-home.css).
 */
export const MobileNav = ({ onNavigate, onCreateOrg }: Props) => {
  const { pathname } = useLocation();
  const { activeOrganization, canEdit } = useOrganization();
  const [teamOpen, setTeamOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const canCreate = canEdit && !!activeOrganization;
  const teamLetter = activeOrganization?.name.trim().charAt(0).toUpperCase() || 'К';
  const openLink = (event: React.MouseEvent, path: string) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    onNavigate(path);
  };

  return <div className={cn('app-mobile-nav sv-ui fixed inset-x-0 bottom-[calc(12px+env(safe-area-inset-bottom))] z-20 mx-auto flex w-fit gap-1 p-1.5 max-[359px]:gap-0.5', FLOATING_BAR)}>
    {canCreate && <>
      <button type="button" aria-label="Новое исследование" title="Новое исследование" aria-haspopup="dialog" onClick={() => setCreateOpen(true)} className={cn(itemClass, buttonClass, idleClass)}>
        <Plus className="h-6 w-6" aria-hidden="true" />
      </button>
      <CreateResearchDialog open={createOpen} onOpenChange={setCreateOpen} />
      <Divider />
    </>}

    <nav className="flex gap-1 max-[359px]:gap-0.5" aria-label="Основные разделы">
      {SECTIONS.map(({ label, path, Icon, ActiveIcon, isActive }) => {
        const active = isActive(pathname);
        const NavIcon = active ? ActiveIcon : Icon;
        return <Link key={path} to={path} aria-label={label} title={label} aria-current={active ? 'page' : undefined} onClick={(event) => openLink(event, path)} className={cn(itemClass, active ? 'text-[#fc8507]' : idleClass)}>
          <NavIcon className="h-6 w-6 shrink-0" aria-hidden="true" />
        </Link>;
      })}
    </nav>

    <Divider />
    <TeamSheet open={teamOpen} onOpenChange={setTeamOpen} onCreateOrg={onCreateOrg}>
      <button type="button" aria-label="Рабочее пространство" title="Переключить команду" className={cn(itemClass, buttonClass, !teamOpen && idleClass)}>
        {/* The team's letter, as in the sidebar; orange only while its sheet is open, like an active section */}
        <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold', teamOpen ? 'bg-[#fc8507] text-white' : 'bg-black/[.08] text-foreground/80 dark:bg-white/[.16]')} aria-hidden="true">{teamLetter}</span>
      </button>
    </TeamSheet>
  </div>;
};
