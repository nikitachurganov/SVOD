import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

type DotBadgeProps = ComponentProps<'span'> & { showDot?: boolean };

export function DotBadge({ children, className, showDot = true, ...props }: DotBadgeProps) {
  return (
    <span {...props} data-slot="dot-badge" className={cn('relative inline-flex shrink-0', className)}>
      {children}
      {showDot && (
        <span
          aria-hidden="true"
          data-slot="dot-badge-indicator"
          className="pointer-events-none absolute -right-[var(--app-space-2)] -top-[var(--app-space-2)] box-border size-[var(--app-space-3)] rounded-full border border-solid border-[color:var(--dot-badge-border)] bg-[var(--primitive-background-brand)]"
        />
      )}
    </span>
  );
}
