import { Button as UiButton } from '@/components/ui/button';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useOrganization } from '../../shared/hooks/organization.hooks';
import { cn } from '@/lib/utils';
import { FLOATING_BAR } from './floatingBar';
import { SECTIONS } from './sections';
import { TeamSheet } from './TeamSheet';
import { AccountMenuTrigger } from './AccountMenuTrigger';

/** Icons only: square buttons, each a full touch target */
const itemClass = 'flex h-11 w-11 shrink-0 cursor-pointer select-none items-center justify-center rounded-lg no-underline transition-colors';
const idleClass = 'text-foreground/70 hover:bg-fill-hover';
const buttonClass = 'border-0 bg-transparent p-0';
/** Sets the two actions apart from the sections; the colour of the menus' dividers */
const Divider = () => <span className="my-2.5 w-px shrink-0 bg-border" aria-hidden="true" />;

interface Props {
  onNavigate: (path: string) => void;
  onCreateOrg: () => void;
}

/**
 * The phone's navigation, a bar floating over the page on the blurred surface of the menus: «Новый тест», the main sections and the team switcher. The pages leave room under it (survey-home.css).
 */
export const MobileNav = ({ onNavigate, onCreateOrg }: Props) => {
  const { pathname } = useLocation();
  const { activeOrganization, canEdit } = useOrganization();
  const [teamOpen, setTeamOpen] = useState(false);
  const canCreate = canEdit && !!activeOrganization;
  const teamName = activeOrganization?.name.trim() || 'Команда';
  const openLink = (event: React.MouseEvent, path: string) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    onNavigate(path);
  };

  return <div className={cn('app-mobile-nav sv-ui fixed inset-x-0 bottom-[calc(12px+env(safe-area-inset-bottom))] z-20 mx-auto flex w-fit gap-1 p-2 max-[359px]:gap-0.5', FLOATING_BAR)}>
    {canCreate && <>
      <UiButton variant="ghost" size="icon-sm" type="button" aria-label="Новый тест" title="Новый тест" onClick={() => onNavigate('/surveys/new')} className={cn(itemClass, buttonClass, idleClass)}>
        <Plus className="h-6 w-6" aria-hidden="true" />
      </UiButton>
      <Divider />
    </>}

    <nav className="flex gap-1 max-[359px]:gap-0.5" aria-label="Основные разделы">
      {SECTIONS.map(({ label, path, Icon, ActiveIcon, isActive }) => {
        const active = isActive(pathname);
        const NavIcon = active ? ActiveIcon : Icon;
        return <Link key={path} to={path} aria-label={label} title={label} aria-current={active ? 'page' : undefined} onClick={(event) => openLink(event, path)} className={cn(itemClass, active ? 'text-primary' : idleClass)}>
          <NavIcon className="h-6 w-6 shrink-0" aria-hidden="true" />
        </Link>;
      })}
    </nav>

    <Divider />
    <TeamSheet open={teamOpen} onOpenChange={setTeamOpen} onCreateOrg={onCreateOrg}>
      {/* Keep the 44 px touch target around the 36 px trigger. */}
      <AccountMenuTrigger name={teamName} compact aria-label="Рабочее пространство" title="Переключить команду" className="relative m-1 after:absolute after:-inset-1" />
    </TeamSheet>
  </div>;
};
