import { createElement, type ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function ContentBlock({ as = 'div', className, ...props }: ComponentProps<'aside'> & { as?: 'div' | 'aside' }) {
  const classes = cn(
    'flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[var(--app-radius-md)] bg-background text-foreground',
    '[--block-gutter:24px] [--block-top:16px] max-md:[--block-gutter:12px] max-md:[--block-top:12px]',
    className,
  );
  return createElement(as, { ...props, className: classes });
}

export function ContentBlockHeader({ className, ...props }: ComponentProps<'header'>) {
  return <header {...props} className={cn('shrink-0 px-[var(--block-gutter)] pt-[var(--block-top)] pb-3', className)} />;
}

export function ContentBlockBody({ className, ...props }: ComponentProps<'div'>) {
  return <div {...props} className={cn('min-h-0 flex-1 overflow-y-auto px-[var(--block-gutter)]', className)} />;
}
