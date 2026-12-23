import { useState, type ReactElement, type ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

export function AppTooltip({ title, children, open, onClickOpen }: {
  title: ReactNode;
  children: ReactElement;
  open?: boolean;
  onClickOpen?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  if (!title) return children;
  return (
    <TooltipProvider delayDuration={250}>
      <Tooltip open={open ?? visible} onOpenChange={setVisible}>
        <TooltipTrigger asChild onClick={onClickOpen ? (event) => {
          event.preventDefault();
          setVisible(true);
        } : undefined}>
          {children}
        </TooltipTrigger>
        <TooltipContent sideOffset={6}>{title}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
