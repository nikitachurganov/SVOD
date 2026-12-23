import { Dialog, DialogClose, DialogContent, DialogTitle } from './dialog';
import { IconButton } from './icon-button';
import { X } from 'lucide-react';
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface Props {
  open?: boolean;
  onClose?: () => void;
  afterOpenChange?: (open: boolean) => void;
  size?: number | string;
  placement?: 'right' | 'bottom';
  height?: string;
  title?: ReactNode;
  children?: ReactNode;
  extra?: ReactNode;
  footer?: ReactNode;
  className?: string;
  rootClassName?: string;
  bodyStyle?: CSSProperties;
  styles?: { body?: CSSProperties };
  footerBackground?: 'muted' | 'surface';
  closeLabel?: string;
  closable?: boolean;
  keyboard?: boolean;
  focusable?: { trap?: boolean; focusTriggerAfterClose?: boolean };
}

export function Drawer({ closeLabel = 'Закрыть', closable = true, keyboard = true, bodyStyle, footerBackground = 'muted', size = 400,
  title, open = false, onClose, afterOpenChange, footer, extra, children, placement = 'right', height, styles,
  className, rootClassName, focusable }: Props) {
  const previous = useRef(false);
  const trigger = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (previous.current === open) return;
    previous.current = open;
    afterOpenChange?.(open);
  }, [open, afterOpenChange]);
  return <Dialog open={open} onOpenChange={next => { if (!next) onClose?.(); }}>
    <DialogContent placement={placement} showCloseButton={false} className={cn('sv-ui sv-drawer', rootClassName, className)} data-placement={placement}
        style={placement === 'bottom' ? { height } : { width: size }} aria-describedby={undefined}
        onEscapeKeyDown={event => { if (!keyboard) event.preventDefault(); }}
        onOpenAutoFocus={() => { trigger.current = document.activeElement as HTMLElement; }}
        onCloseAutoFocus={event => {
          event.preventDefault();
          if (focusable?.focusTriggerAfterClose !== false) trigger.current?.focus({ preventScroll: true });
        }}>
        <div className={title || extra || closable ? 'sv-drawer-header' : 'sr-only'}>
          <DialogTitle className="sv-drawer-title">{title ?? <span className="sr-only">Панель</span>}</DialogTitle>
          {extra}
          {closable && <DialogClose asChild>
            <IconButton variant="ghost" size="sm" aria-label={closeLabel}><X aria-hidden /></IconButton>
          </DialogClose>}
        </div>
        <div className="sv-drawer-body" style={bodyStyle ?? styles?.body}>{children}</div>
        {footer && <div className="sv-drawer-footer" data-background={footerBackground}>{footer}</div>}
    </DialogContent>
  </Dialog>;
}
