import { useState } from 'react';
import { LayoutGrid, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useOrganization } from '../../hooks/organization.hooks';
import { Button } from '@/components/ui/button';
import { CreateResearchDialog } from './CreateResearchDialog';

export const CreateResearchButton = ({ compact = false }: { compact?: boolean }) => {
  const [open, setOpen] = useState(false);
  const { canEdit, activeOrganization } = useOrganization();
  if (!canEdit || !activeOrganization) return null;
  const dialog = <CreateResearchDialog open={open} onOpenChange={setOpen} />;
  if (!compact) return <>
    <Button className="h-8 rounded-lg px-3.5 text-xs font-semibold shadow-xs" aria-haspopup="dialog" onClick={() => setOpen(true)}>Новое исследование</Button>
    {dialog}
  </>;
  return <div className="flex items-center gap-2 sm:gap-3">
    <Link to="/surveys/templates" className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/50 sm:text-sm"><LayoutGrid className="h-4 w-4 shrink-0 text-foreground/80" aria-hidden="true" />Начать с шаблона</Link>
    {/* The same primary button as «Редактировать»: 8px corners, icon and a label */}
    <Button aria-haspopup="dialog" onClick={() => setOpen(true)}><Plus data-icon="inline-start" />Новое исследование</Button>
    {dialog}
  </div>;
};
