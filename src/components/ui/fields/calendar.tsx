import { OptionsSelect } from '@/shared/ui/OptionsSelect';
import { IconButton } from '../icon-button';
import { useRef, useState, type KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import dayjs, { type Dayjs } from 'dayjs';
import 'dayjs/locale/ru';

export function Calendar({ value, start, end, minDate, maxDate, onPick }: {
  value?: Dayjs | null; start?: Dayjs | null; end?: Dayjs | null; minDate?: Dayjs; maxDate?: Dayjs;
  onPick: (date: Dayjs) => void;
}) {
  const within = (date: Dayjs) => {
    if (minDate && date.isBefore(minDate, 'day')) return minDate;
    if (maxDate && date.isAfter(maxDate, 'day')) return maxDate;
    return date;
  };
  const [cursor, setCursor] = useState(() => within(value ?? dayjs()).locale('ru').startOf('day'));
  const [hover, setHover] = useState<Dayjs>();
  const root = useRef<HTMLDivElement>(null);
  const first = cursor.startOf('month').startOf('week');
  const from = start && start.isValid() ? start : null;
  const to = end ?? hover;
  const move = (date: Dayjs, focus = false) => {
    setCursor(within(date).locale('ru').startOf('day'));
    if (focus) requestAnimationFrame(() => root.current?.querySelector<HTMLButtonElement>('.sv-days [tabindex="0"]')?.focus());
  };
  const keys = (e: KeyboardEvent) => {
    const offsets: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 };
    if (e.key in offsets) move(cursor.add(offsets[e.key], 'day'), true);
    else if (e.key === 'PageDown' || e.key === 'PageUp') move(cursor.add(e.key === 'PageDown' ? 1 : -1, 'month'), true);
    else return;
    e.preventDefault();
  };
  return <div className="sv-calendar" ref={root}>
    <header>
      <OptionsSelect size="small" className="sv-calendar-month px-2 gap-1" aria-label="Месяц" value={cursor.month()}
        options={Array.from({ length: 12 }, (_, i) => ({ value: i, label: cursor.month(i).format('MMMM') }))}
        onChange={month => move(cursor.month(month))} />
      <OptionsSelect size="small" className="sv-calendar-year w-[84px] px-2 gap-1" aria-label="Год" value={cursor.year()}
        options={Array.from({ length: 201 }, (_, i) => {
          const year = cursor.year() + i - 100;
          return { value: year, label: year };
        })}
        onChange={year => move(cursor.year(year))} />
      <IconButton variant="ghost" size="sm" aria-label="Предыдущий месяц" disabled={minDate && !cursor.isAfter(minDate, 'month')}
        onClick={() => move(cursor.subtract(1, 'month'))}><ChevronLeft /></IconButton>
      <IconButton variant="ghost" size="sm" aria-label="Следующий месяц" disabled={maxDate && !cursor.isBefore(maxDate, 'month')}
        onClick={() => move(cursor.add(1, 'month'))}><ChevronRight /></IconButton>
    </header>
    <div className="sv-days" onKeyDown={keys} onMouseLeave={() => setHover(undefined)}>
      {['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d => <span key={d}>{d}</span>)}
      {Array.from({ length: 42 }, (_, i) => {
        const d = first.add(i, 'day');
        const selected = from ? d.isSame(from, 'day') || d.isSame(end ?? from, 'day') : !!value && d.isSame(value, 'day');
        const between = from && to && ((d.isAfter(from, 'day') && d.isBefore(to, 'day')) ||
          (d.isBefore(from, 'day') && d.isAfter(to, 'day')));
        return <button key={i} type="button" disabled={!within(d).isSame(d, 'day')} aria-label={d.format('DD.MM.YYYY')}
          aria-pressed={selected} aria-current={d.isSame(dayjs(), 'day') ? 'date' : undefined}
          tabIndex={d.isSame(cursor, 'day') ? 0 : -1} data-outside={d.month() !== cursor.month()} data-between={!!between}
          onMouseEnter={() => { if (from && !end) setHover(d); }}
          onClick={() => { move(d); onPick(d); }}>{d.date()}</button>;
      })}
    </div>
  </div>;
}

export function TimeColumns({ value, onPick }: { value: Dayjs; onPick: (next: Dayjs) => void }) {
  return <div className="sv-clock">
    {(['hour', 'minute'] as const).map(unit => <div key={unit} role="group" aria-label={unit === 'hour' ? 'Часы' : 'Минуты'}
      ref={node => {
        const selected = node?.querySelector<HTMLButtonElement>('[aria-pressed=true]');
        if (node && selected && (selected.offsetTop < node.scrollTop || selected.offsetTop + selected.offsetHeight > node.scrollTop + node.clientHeight)) {
          node.scrollTop = selected.offsetTop;
        }
      }}>
      {Array.from({ length: unit === 'hour' ? 24 : 60 }, (_, i) => <button key={i} type="button"
        aria-pressed={value[unit]() === i} onClick={() => onPick(value.set(unit, i))}>
        {String(i).padStart(2, '0')}
      </button>)}
    </div>)}
  </div>;
}

