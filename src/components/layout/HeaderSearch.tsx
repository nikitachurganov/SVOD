import { useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { useOrganization } from '../../shared/hooks/organization.hooks';
import { SurveySearchDialog } from './SurveySearchDialog';

/** The phone's search: an icon button next to the logo, dressed like the header's bell */
export const HeaderSearch = () => {
  const { activeOrganization } = useOrganization();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  return <div className="sv-ui flex shrink-0">
    <button ref={trigger} type="button" aria-label="Поиск в команде" aria-haspopup="dialog" onClick={() => setOpen(true)} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-0 bg-transparent p-0 text-foreground/80 transition-colors hover:bg-black/5 dark:hover:bg-white/10">
      <Search className="h-4 w-4" aria-hidden="true" />
    </button>
    {open && <SurveySearchDialog key={activeOrganization?.id ?? 'none'} organizationId={activeOrganization?.id ?? null} onClose={() => { setOpen(false); requestAnimationFrame(() => trigger.current?.focus()); }} />}
  </div>;
};
