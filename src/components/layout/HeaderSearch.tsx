import { Button as UiButton } from '@/components/ui/button';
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
    <UiButton variant="ghost" size="icon-sm" ref={trigger} type="button" aria-label="Поиск в команде" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Search className="h-4 w-4" aria-hidden="true" />
    </UiButton>
    {open && <SurveySearchDialog key={activeOrganization?.id ?? 'none'} organizationId={activeOrganization?.id ?? null} onClose={() => { setOpen(false); requestAnimationFrame(() => trigger.current?.focus()); }} />}
  </div>;
};
