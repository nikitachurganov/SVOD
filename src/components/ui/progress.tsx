import type { ComponentProps } from 'react';
import { Progress as Primitive } from 'radix-ui';
import { cn } from '@/lib/utils';

export function Progress({ className, value = 0, indicatorClassName, ...props }:
  Omit<ComponentProps<typeof Primitive.Root>, 'max'> & { indicatorClassName?: string }) {
  const percent = Math.max(0, Math.min(100, value ?? 0));
  return <Primitive.Root data-slot="progress" value={percent}
    className={cn('relative h-2 w-full overflow-hidden rounded-full bg-[var(--progress-track,var(--app-border-secondary))]', className)} {...props}>
    <Primitive.Indicator data-slot="progress-indicator"
      className={cn('h-full w-full rounded-full bg-primary motion-safe:transition-transform', indicatorClassName)}
      style={{ transform: 'translateX(' + (percent - 100) + '%)' }} />
  </Primitive.Root>;
}
