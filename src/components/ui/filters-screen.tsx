import type { ReactNode } from 'react';
import { XIcon } from 'lucide-react';
import { DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog';

/**
 * Rule of the service: on a phone, filters open over the whole screen (docs/FRONTEND_RULES.md).
 * Use this instead of DialogContent inside a Dialog. The title and the footer with the buttons stay
 * put, the fields between them scroll.
 */
export function FiltersScreenContent({
  title = 'Фильтры',
  footer,
  children,
}: {
  title?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <DialogContent
      aria-describedby={undefined}
      showCloseButton={false}
      className="sv-ui top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none p-0 ring-0 sm:max-w-none"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
        <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
        <DialogClose className="-mr-2 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-foreground hover:bg-black/5 dark:hover:bg-white/10" aria-label="Закрыть">
          <XIcon className="size-5" aria-hidden="true" />
        </DialogClose>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-2">{children}</div>
      {footer && <div className="flex shrink-0 gap-2 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>}
    </DialogContent>
  );
}
