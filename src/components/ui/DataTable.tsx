import { useState, type CSSProperties, type HTMLAttributes, type Key, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageControls } from '@/shared/ui/PageControls';
import { Table as TableRoot, TableHeader, TableBody, TableFooter, TableRow, TableHead, TableCell } from './table';
import { Button } from './button';
import { Empty } from './display';

type Order = 'ascend' | 'descend';
interface Column<T> {
  title?: ReactNode;
  key?: Key;
  dataIndex?: string;
  width?: number | string;
  align?: 'left' | 'right' | 'center';
  className?: string;
  hidden?: boolean;
  fixed?: 'left' | 'right';
  sorter?: boolean | ((a: T, b: T) => number);
  sortOrder?: Order | null;
  children?: ColumnsType<T>;
  // Cells can read a different property in each column, but always receive the typed record.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  render?: (value: any, record: T, index: number) => ReactNode;
}
export type ColumnsType<T> = Column<T>[];
export interface SorterResult<T> { columnKey?: Key; order?: Order; column?: Column<T> }
export interface TablePaginationConfig {
  current?: number;
  pageSize?: number;
  total?: number;
  showTotal?: (total: number) => ReactNode;
  onChange?: (page: number, size: number) => void;
  pageSizeOptions?: readonly number[];
  showSizeChanger?: boolean;
}
interface Props<T> {
  columns: ColumnsType<T>;
  dataSource?: readonly T[];
  rowKey: string | ((row: T) => Key);
  className?: string;
  rowClassName?: (row: T) => string;
  onRow?: (row: T) => HTMLAttributes<HTMLTableRowElement>;
  loading?: boolean;
  locale?: { emptyText: ReactNode };
  size?: 'small' | 'middle';
  scroll?: { x: string | number };
  tableLayout?: CSSProperties['tableLayout'];
  summary?: (rows: readonly T[]) => ReactNode;
  pagination?: false | TablePaginationConfig;
  onChange?: (page: TablePaginationConfig, filters: object, sort: SorterResult<T>) => void;
}

function Summary({ children }: { children?: ReactNode }) {
  return <TableFooter>{children}</TableFooter>;
}
Summary.Row = function Row({ children }: { children?: ReactNode }) { return <TableRow>{children}</TableRow>; };
Summary.Cell = function Cell({ children, colSpan, align }: { children?: ReactNode; index: number; colSpan?: number; align?: CSSProperties['textAlign'] }) {
  return <TableCell colSpan={colSpan} style={{ textAlign: align }}>{children}</TableCell>;
};

function DataTable<T extends object>({ columns, dataSource = [], rowKey, pagination, onChange, onRow, rowClassName,
  className, size, loading, locale, summary, scroll, tableLayout }: Props<T>) {
  const [sort, setSort] = useState<SorterResult<T>>({});
  const top = columns.filter(col => !col.hidden);
  const nested = top.flatMap(col => col.children ?? []);
  const leaves = top.flatMap(col => col.children ?? [col]);
  const keyOf = (col: Column<T>) => col.key ?? col.dataIndex ?? leaves.indexOf(col);
  const controlled = top.find(col => col.sortOrder);
  const active = controlled ? { columnKey: keyOf(controlled), order: controlled.sortOrder || undefined } : sort;
  const sortedBy = leaves.find(col => keyOf(col) === active.columnKey);
  const compare = sortedBy?.sorter;
  const rows = typeof compare === 'function' && active.order
    ? [...dataSource].sort((a,b) => compare(a,b) * (active.order === 'descend' ? -1 : 1)) : dataSource;

  const cell = (col: Column<T>) => ({
    className: cn(col.fixed && 'sv-table-cell-fix-' + col.fixed, col.className),
    style: { textAlign: col.align, width: col.width },
  });
  const header = (col: Column<T>, index: number) => {
    const key = col.key ?? col.dataIndex ?? index;
    const order = keyOf(col) === active.columnKey ? active.order : undefined;
    const Icon = order === 'ascend' ? ArrowUp : order === 'descend' ? ArrowDown : ArrowUpDown;
    const change = () => {
      const next: SorterResult<T> = { columnKey: keyOf(col), column: col,
        order: !order ? 'ascend' : order === 'ascend' ? 'descend' : undefined };
      if (typeof col.sorter === 'function') setSort(next);
      onChange?.({ ...(pagination || {}), current: 1 }, {}, next);
    };
    return <TableHead key={key} {...cell(col)} scope={col.children ? 'colgroup' : 'col'}
      colSpan={col.children?.length} rowSpan={nested.length && !col.children ? 2 : 1}
      aria-sort={order === 'ascend' ? 'ascending' : order ? 'descending' : undefined}>
      {col.sorter ? <Button variant="ghost" size="sm" className="-mx-2 h-auto max-w-full whitespace-normal px-2 py-1 text-left text-inherit" onClick={change}>
        {col.title}<Icon size={15} aria-hidden />
      </Button> : col.title}
    </TableHead>;
  };
  return <div className={cn('sv-table-wrapper', className)} data-size={size} aria-busy={!!loading}>
    <TableRoot loading={!!loading} style={{ tableLayout, width: scroll?.x ?? '100%', minWidth: '100%' }}>
        <colgroup>{leaves.map(col => <col key={keyOf(col)} style={{ width: col.width }} />)}</colgroup>
        <TableHeader><TableRow>{top.map(header)}</TableRow>{nested.length > 0 && <TableRow>{nested.map(header)}</TableRow>}</TableHeader>
        <TableBody>
          {rows.map((row, i) => {
            const id = typeof rowKey === 'function' ? rowKey(row) : row[rowKey as keyof T] as Key;
            return <TableRow key={id} className={rowClassName?.(row)} {...onRow?.(row)}>
              {leaves.map(col => {
                const value = col.dataIndex ? row[col.dataIndex as keyof T] : undefined;
                return <TableCell key={keyOf(col)} {...cell(col)}>{col.render ? col.render(value, row, i) : value as ReactNode}</TableCell>;
              })}
            </TableRow>;
          })}
          {!rows.length && !loading && <TableRow><TableCell colSpan={leaves.length}><Empty description={locale?.emptyText} /></TableCell></TableRow>}
        </TableBody>
        {summary?.(rows)}
    </TableRoot>
    {pagination && <PageControls
      className="sv-table-pagination sv-pagination my-3 justify-end"
      size="small"
      current={pagination.current ?? 1}
      pageSize={pagination.pageSize ?? 10}
      total={pagination.total}
      showTotal={pagination.showTotal}
      pageSizeOptions={pagination.showSizeChanger ? pagination.pageSizeOptions : undefined}
      onChange={(current, pageSize) => {
        pagination.onChange?.(current, pageSize);
        onChange?.({ current, pageSize }, {}, active);
      }}
    />}
  </div>;
}

export const Table = Object.assign(DataTable, { Summary });
