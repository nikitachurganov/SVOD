import { useRef, type ComponentProps, type PointerEvent } from 'react';
import { DialogContent } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

/** A dialog laid out as a bottom sheet: as wide as the screen, sliding up from its edge */
const SHEET = 'top-auto bottom-0 left-0 flex max-h-[92dvh] w-full max-w-full translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-t-3xl rounded-b-none p-0 duration-200 data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom sm:max-w-full';

/** How far down the sheet has to be pulled to close */
const PULL_TO_CLOSE = 80;

/** The grabber of a bottom sheet: pull it down, or tap it, to close the sheet. `close` says whether it did */
export const SheetHandle = ({ close }: { close: () => boolean }) => {
  const start = useRef<number | null>(null);
  const pulled = useRef(false);
  const move = (button: HTMLElement, offset: number) => {
    // A shadcn sheet, or the antd drawer AppModal turns into on a phone
    const sheet = button.closest<HTMLElement>('[data-slot="dialog-content"], .ant-drawer-section');
    if (!sheet) return;
    sheet.style.transition = start.current === null ? 'transform 160ms ease-out' : 'none';
    sheet.style.transform = offset ? `translateY(${offset}px)` : '';
  };
  const release = (event: PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    if (start.current === null) return;
    const offset = event.clientY - start.current;
    start.current = null;
    // A closing sheet keeps its place: the slide-out goes on from where the finger left it
    if (cancelled || offset < PULL_TO_CLOSE || !close()) move(event.currentTarget, 0);
  };
  return <button
    type="button"
    aria-label="Закрыть"
    className="flex h-7 w-full shrink-0 cursor-grab touch-none items-center justify-center border-0 bg-transparent p-0"
    onPointerDown={(event) => { start.current = event.clientY; pulled.current = false; event.currentTarget.setPointerCapture(event.pointerId); }}
    onPointerMove={(event) => {
      if (start.current === null) return;
      const offset = Math.max(0, event.clientY - start.current);
      if (offset > 4) pulled.current = true;
      move(event.currentTarget, offset);
    }}
    onPointerUp={(event) => release(event, false)}
    onPointerCancel={(event) => release(event, true)}
    // A pull ends with a click too; only a plain tap (or the keyboard) closes here
    onClick={() => { if (!pulled.current) close(); pulled.current = false; }}
  >
    <span className="h-1 w-9 rounded-full bg-black/20 dark:bg-white/25" aria-hidden="true" />
  </button>;
};

/**
 * The content of a `Dialog` on a phone: a bottom sheet with a grabber instead of the close cross.
 * Everything under the grabber scrolls as one. A sheet with a description passes its `aria-describedby`.
 */
export const BottomSheetContent = ({ close, className, children, ...props }: ComponentProps<typeof DialogContent> & { close: () => boolean }) => (
  <DialogContent aria-describedby={undefined} {...props} className={cn('sv-ui', SHEET, className)} showCloseButton={false}>
    <SheetHandle close={close} />
    <div className="flex min-h-0 flex-col gap-2 overflow-y-auto px-4 pb-[calc(16px+env(safe-area-inset-bottom))]">{children}</div>
  </DialogContent>
);
