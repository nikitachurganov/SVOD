import type { ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

export function Loading({ size, spinning = true, children, 'aria-label': label = 'Загрузка' }: {
  size?: 'small' | 'large';
  spinning?: boolean;
  children?: ReactNode;
  'aria-label'?: string;
}) {
  const indicator = <LoaderCircle role="status" aria-label={label} size={size === 'small' ? 16 : size === 'large' ? 32 : 22}
    className="animate-spin text-[var(--app-primary)] motion-reduce:animate-none" />;
  if (children === undefined) return spinning ? indicator : null;
  return (
    <div className="relative min-w-0" aria-busy={spinning}>
      <div inert={spinning} className={spinning ? 'opacity-50' : undefined}>{children}</div>
      {spinning && <div className="absolute inset-0 grid min-h-8 place-items-center">{indicator}</div>}
    </div>
  );
}

export function LoadingBlock({ rows = 3, avatar, title = true }: {
  rows?: number;
  avatar?: boolean;
  title?: boolean;
}) {
  return (
    <div role="status" aria-label="Загрузка" className="flex w-full gap-4 py-2">
      {avatar && <Skeleton className="size-10 shrink-0 rounded-full" />}
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {title && <Skeleton className="mb-2 h-5 w-2/5" />}
        {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-4 w-full last:w-3/5" />)}
      </div>
    </div>
  );
}
