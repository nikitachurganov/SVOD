import { useState, type ReactElement, type ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

export function AppTooltip({ title, children, open, onClickOpen, disableHoverableContent }: {
  title: ReactNode;
  children: ReactElement;
  open?: boolean;
  onClickOpen?: boolean;
  disableHoverableContent?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  if (!title) return children;
  return (
    <TooltipProvider delayDuration={250}>
      <Tooltip open={open ?? visible} onOpenChange={setVisible} disableHoverableContent={disableHoverableContent}>
        <TooltipTrigger asChild onClick={onClickOpen ? (event) => {
          event.preventDefault();
          setVisible(true);
        } : undefined}>
          {children}
        </TooltipTrigger>
        <TooltipContent sideOffset={6} data-pass-through={disableHoverableContent || undefined}>
          {title}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
