import { Drawer as AntDrawer, type DrawerProps } from 'antd';
import { X } from 'lucide-react';
import type { CSSProperties } from 'react';

type Props = Omit<DrawerProps, 'placement' | 'styles' | 'classNames' | 'closable' | 'mask' | 'width'> & {
  bodyStyle?: CSSProperties;
  footerBackground?: 'muted' | 'surface';
  closeLabel?: string;
  closable?: boolean;
};

/** Floating side panel. The same gutter limits the width even for a full-width chat. */
export function Drawer({ closeLabel = 'Закрыть', closable = true, bodyStyle, footerBackground = 'muted', size = 400, ...props }: Props) {
  return (
    <AntDrawer
      {...props}
      placement="right"
      size={size}
      closable={closable && { placement: 'end', closeIcon: <X size={16} aria-hidden="true" />, 'aria-label': closeLabel }}
      mask={{ blur: false }}
      classNames={{
        section: 'overflow-hidden rounded-[var(--app-radius-md)] border border-solid border-border bg-popover shadow-[var(--app-elevation-3)]',
        header: 'border-b-border px-4 py-3',
        title: 'min-w-0 text-base leading-6 font-medium break-words text-foreground',
        close: 'size-8 rounded-lg text-foreground hover:bg-fill-hover',
        body: 'p-4',
        footer: `border-t-border p-4 ${footerBackground === 'surface' ? 'bg-transparent' : 'bg-muted'}`,
      }}
      styles={{
        wrapper: { insetBlock: 16, insetInlineEnd: 16, maxWidth: 'calc(100% - 32px)', height: 'auto', boxShadow: 'none' },
        mask: { background: 'var(--app-overlay)' },
        body: bodyStyle,
      }}
    />
  );
}
