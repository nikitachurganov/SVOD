import { Check, Plus } from 'lucide-react';
import { UserAvatar } from '@/shared/ui/UserAvatar';
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

interface Props {
  organizations: readonly { id: string; name: string }[];
  activeId?: string;
  selectTeam: (id: string) => void;
  onCreateOrg: () => void;
}

/** The workspaces and «Создать команду»: the team menu of the sidebar (the phone has TeamSheet) */
export const TeamMenuItems = ({ organizations, activeId, selectTeam, onCreateOrg }: Props) => {
  return <>
    <div className="flex flex-col gap-1" role="group" aria-label="Рабочие пространства">
      {organizations.map((org) => {
        const selected = org.id === activeId;
        return <DropdownMenuItem key={org.id} aria-current={selected || undefined} onSelect={() => selectTeam(org.id)} className={cn('py-1 pl-1', selected && 'bg-orange-50 dark:bg-white/[.08]')}>
          <UserAvatar name={org.name} shape="rounded-square" />
          <span className="min-w-0 flex-1 truncate text-foreground" title={org.name}>{org.name}</span>
          {selected && <Check className="h-4 w-4 shrink-0 text-[#fc8507] dark:text-[#ffa040]" aria-label="Текущая команда" />}
        </DropdownMenuItem>;
      })}
    </div>
    <DropdownMenuSeparator />
    <DropdownMenuItem icon={Plus} onSelect={onCreateOrg}>Создать команду</DropdownMenuItem>
  </>;
};
