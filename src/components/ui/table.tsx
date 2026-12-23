import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Table({ className, children, loading, ...props }: ComponentProps<'table'> & { loading?: boolean }) {
  return <div data-slot="table-container" className="sv-table-content relative w-full overflow-auto">
    <table data-slot="table" className={cn('sv-table text-sm', className)} inert={loading} {...props}>
      {children}
    </table>
    {loading && <div role="status" aria-label="Загрузка" className="sv-table-loading">Загрузка…</div>}
  </div>;
}

export function TableHeader({ className, ...props }: ComponentProps<'thead'>) {
  return <thead data-slot="table-header" className={cn('sv-table-thead', className)} {...props} />;
}

export function TableBody({ className, ...props }: ComponentProps<'tbody'>) {
  return <tbody data-slot="table-body" className={cn('sv-table-tbody', className)} {...props} />;
}

export function TableFooter({ className, ...props }: ComponentProps<'tfoot'>) {
  return <tfoot data-slot="table-footer" className={cn('sv-table-summary font-medium', className)} {...props} />;
}

export function TableRow({ className, ...props }: ComponentProps<'tr'>) {
  return <tr data-slot="table-row" className={cn('sv-table-row transition-colors', className)} {...props} />;
}

export function TableHead({ className, ...props }: ComponentProps<'th'>) {
  return <th data-slot="table-head" className={cn('sv-table-cell align-middle', className)} {...props} />;
}

export function TableCell({ className, ...props }: ComponentProps<'td'>) {
  return <td data-slot="table-cell" className={cn('sv-table-cell align-middle', className)} {...props} />;
}
