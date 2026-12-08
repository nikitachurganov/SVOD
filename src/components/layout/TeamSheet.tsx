import { useRef, type ReactElement } from 'react';
import { Check, Plus } from 'lucide-react';
import { useOrganization } from '../../shared/hooks/organization.hooks';
import { BottomSheetContent } from '@/components/ui/bottom-sheet';
import { Dialog, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useTeamSwitch } from './useTeamSwitch';

/** A full touch target per row, on the hover of the menus */
const rowClass = 'flex h-12 w-full shrink-0 cursor-pointer items-center gap-3 rounded-xl border-0 bg-transparent px-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-black/5 dark:hover:bg-white/10';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreateOrg: () => void;
  /** The button that opens the sheet; focus returns to it on close */
  children: ReactElement;
}

/** The phone's team switcher: what the sidebar's team menu holds, in a bottom sheet */
export const TeamSheet = ({ open, onOpenChange, onCreateOrg, children }: Props) => {
  const { organizations, activeOrganization } = useOrganization();
  const switchTeam = useTeamSwitch();
  const close = () => { onOpenChange(false); return true; };
  // The «new team» window takes the focus; the closing sheet must not pull it back to its button
  const creating = useRef(false);

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogTrigger asChild>{children}</DialogTrigger>
    <BottomSheetContent
      close={close}
      onCloseAutoFocus={(event) => {
        if (creating.current) event.preventDefault();
        creating.current = false;
      }}
    >
      <DialogHeader className="pb-1">
        <DialogTitle className="text-base font-semibold">Команды</DialogTitle>
      </DialogHeader>
      <div className="flex shrink-0 flex-col gap-1" role="group" aria-label="Рабочие пространства">
        {organizations.map((org) => {
          const selected = org.id === activeOrganization?.id;
          return <button key={org.id} type="button" aria-current={selected ? 'true' : undefined} onClick={() => { close(); switchTeam(org.id); }} className={cn(rowClass, selected && 'bg-orange-50 dark:bg-white/[.08]')}>
            <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold', selected ? 'bg-[#fc8507] text-white' : 'bg-black/[.06] text-foreground/80 dark:bg-white/[.12] dark:text-white/90')} aria-hidden="true">{org.name.trim().charAt(0).toUpperCase()}</span>
            <span className="min-w-0 flex-1 truncate">{org.name}</span>
            {selected && <Check className="h-5 w-5 shrink-0 text-[#fc8507] dark:text-[#ffa040]" aria-label="Текущая команда" />}
          </button>;
        })}
      </div>
      <div className="h-px shrink-0 bg-black/10 dark:bg-white/10" aria-hidden="true" />
      <button type="button" className={rowClass} onClick={() => { creating.current = true; close(); onCreateOrg(); }}>
        <span className="flex w-8 shrink-0 justify-center" aria-hidden="true"><Plus className="h-5 w-5 text-muted-foreground" /></span>
        Создать команду
      </button>
    </BottomSheetContent>
  </Dialog>;
};
