import { Check, Plus } from 'lucide-react';
import { useOrganization } from '../../shared/hooks/organization.hooks';
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { useTeamSwitch } from './useTeamSwitch';

const itemClass = 'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium';

/** The workspaces and «Создать команду»: the team menu of the sidebar (the phone has TeamSheet) */
export const TeamMenuItems = ({ onCreateOrg }: { onCreateOrg: () => void }) => {
  const { organizations, activeOrganization } = useOrganization();
  const selectTeam = useTeamSwitch();

  return <>
    <div className="flex flex-col gap-1" role="group" aria-label="Рабочие пространства">
      {organizations.map((org) => {
        const selected = org.id === activeOrganization?.id;
        return <DropdownMenuItem key={org.id} onSelect={() => selectTeam(org.id)} className={cn(itemClass, 'py-1 pl-1', selected && 'bg-orange-50 dark:bg-white/[.08]')}>
          <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-bold', selected ? 'bg-[#fc8507] text-white' : 'bg-black/[.06] text-foreground/80 dark:bg-white/[.12] dark:text-white/90')}>{org.name.trim().charAt(0).toUpperCase()}</span>
          <span className="min-w-0 flex-1 truncate text-foreground" title={org.name}>{org.name}</span>
          {selected && <Check className="h-4 w-4 shrink-0 text-[#fc8507] dark:text-[#ffa040]" aria-label="Текущая команда" />}
        </DropdownMenuItem>;
      })}
    </div>
    <DropdownMenuSeparator className="mx-0 my-1.5" />
    <DropdownMenuItem className={cn(itemClass, 'pl-1')} onSelect={onCreateOrg}><span className="flex w-6 shrink-0 justify-center"><Plus className="h-4 w-4 text-muted-foreground" /></span>Создать команду</DropdownMenuItem>
  </>;
};
