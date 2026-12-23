import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from './card';
import { IconButton } from './icon-button';
import { X } from 'lucide-react';

interface Props {
  target: HTMLElement | null;
  mask: boolean;
  radius: number;
  title: string;
  description: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

export function Tour({ target, mask, radius, title, description, onClose, children }: Props) {
  const panel = useRef<HTMLElement>(null);
  const hole = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const card = panel.current;
    if (!card) return;
    const update = () => {
      const rect = target?.getBoundingClientRect();
      const w = card.offsetWidth, h = card.offsetHeight;
      let left = (innerWidth - w) / 2, top = (innerHeight - h) / 2;
      if (rect) {
        const space = 16;
        left = rect.left + (rect.width - w) / 2;
        if (innerHeight - rect.bottom >= h + space * 2) top = rect.bottom + space;
        else if (rect.top >= h + space * 2) top = rect.top - h - space;
        else if (rect.left >= w + space * 2) left = rect.left - w - space;
        else if (innerWidth - rect.right >= w + space * 2) left = rect.right + space;
        else top = rect.top < innerHeight / 2 ? innerHeight - h - space : space;
      }
      card.style.left = Math.max(12, Math.min(left, innerWidth - w - 12)) + 'px';
      card.style.top = Math.max(12, Math.min(top, innerHeight - h - 12)) + 'px';
      if (hole.current) Object.assign(hole.current.style, {
        left: (rect ? rect.left - 4 : 0) + 'px', top: (rect ? rect.top - 4 : 0) + 'px',
        width: (rect ? rect.width + 8 : 0) + 'px', height: (rect ? rect.height + 8 : 0) + 'px',
      });
    };
    target?.scrollIntoView({ block: 'center', inline: 'nearest' });
    update();
    const observer = new ResizeObserver(update);
    // A modal can reach its final position after the opening animation.
    const host = target?.closest('[data-slot="dialog-content"]');
    host?.addEventListener('animationend', update);
    observer.observe(card);
    if (target) observer.observe(target);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      observer.disconnect();
      host?.removeEventListener('animationend', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [target]);
  useLayoutEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', escape, true);
    return () => window.removeEventListener('keydown', escape, true);
  }, [onClose]);
  return createPortal(<div className="tour-popup" role="region" aria-label="Обучение">
    {mask && <div className="sv-tour-mask" ref={hole} style={{ borderRadius: radius }} />}
    <aside ref={panel} className="sv-tour" aria-live="polite">
      <Card className="gap-3 overflow-visible bg-popover text-popover-foreground">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardAction className="-mr-2 -mt-2">
            <IconButton variant="ghost" size="sm" aria-label="Выйти из обучения" onClick={onClose}><X aria-hidden /></IconButton>
          </CardAction>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div>{description}</div>
          {children}
        </CardContent>
      </Card>
    </aside>
  </div>, document.body);
}
