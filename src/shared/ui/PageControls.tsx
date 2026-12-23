import type { CSSProperties, ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem } from '@/components/ui/pagination';
import { OptionsSelect } from './OptionsSelect';

interface PageControlsProps {
  current: number;
  pageSize: number;
  total?: number;
  pageSizeOptions?: readonly number[];
  hideOnSinglePage?: boolean;
  onChange: (page: number, size: number) => void;
  showTotal?: (total: number, range: [number, number]) => ReactNode;
  className?: string;
  style?: CSSProperties;
  size?: 'small';
}

export function PageControls({
  current, total = 0, pageSize, pageSizeOptions, hideOnSinglePage, showTotal, onChange, size, className, style,
}: PageControlsProps) {
  const count = Math.max(1, Math.ceil(total / pageSize));
  if (hideOnSinglePage && count === 1) return null;
  const page = Math.max(1, Math.min(current, count));
  const pages = Array.from(new Set([1, page - 1, page, page + 1, count])).filter(n => n >= 1 && n <= count);
  const buttonSize = size === 'small' ? 'icon-sm' : 'icon';
  return (
    <Pagination aria-label="Страницы" className={'flex-wrap items-center gap-2 ' + (className ?? '')} style={style}>
      {showTotal?.(total, [total ? (page - 1) * pageSize + 1 : 0, Math.min(page * pageSize, total)])}
      <PaginationContent>
        <PaginationItem>
          <Button type="button" aria-label="Предыдущая страница" size={buttonSize} variant="ghost" disabled={page === 1}
            onClick={() => onChange(page - 1, pageSize)}><ChevronLeft /></Button>
        </PaginationItem>
        {pages.map((n, i) => (
          <PaginationItem key={n} className="inline-flex items-center">
            {i > 0 && n - pages[i - 1] > 1 && <PaginationEllipsis />}
            <Button type="button" aria-current={page === n ? 'page' : undefined} variant={page === n ? 'outline' : 'ghost'}
              size={buttonSize} onClick={() => onChange(n, pageSize)}>{n}</Button>
          </PaginationItem>
        ))}
        <PaginationItem>
          <Button type="button" aria-label="Следующая страница" size={buttonSize} variant="ghost" disabled={page === count}
            onClick={() => onChange(page + 1, pageSize)}><ChevronRight /></Button>
        </PaginationItem>
      </PaginationContent>
      {pageSizeOptions && (
        <OptionsSelect size="small" className="sv-pagination-options w-fit" aria-label="На странице" value={pageSize}
          options={pageSizeOptions.map(value => ({ value, label: value + ' на странице' }))}
          onChange={next => onChange(1, next)} />
      )}
    </Pagination>
  );
}
