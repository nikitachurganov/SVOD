import { InputGroup, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { useId, useRef, useState, type AriaAttributes, type CSSProperties, type ReactNode } from 'react';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import dayjs, { type Dayjs } from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { CalendarDays, Clock, X } from 'lucide-react';
import type { FieldBackground } from '@/shared/ui/fieldBackground';
import type { FieldSize } from '@/shared/ui/fieldSize';
import { Button } from './button';
import { Calendar, TimeColumns } from './fields/calendar';
import { cn } from '@/lib/utils';

dayjs.extend(customParseFormat);

interface Common extends AriaAttributes {
  id?: string;
  style?: CSSProperties;
  className?: string;
  size?: FieldSize;
  background?: FieldBackground;
  status?: 'error';
  disabled?: boolean;
  format?: string;
  defaultOpen?: boolean;
  minDate?: Dayjs;
  maxDate?: Dayjs;
}

interface Single extends Common {
  value?: Dayjs | null;
  defaultValue?: Dayjs | null;
  onChange?: (date: Dayjs | null) => void;
  placeholder?: string;
  showTime?: boolean;
  suffixIcon?: ReactNode;
}

function mask(raw: string, format: string) {
  const digits = raw.replace(/\D/g, '');
  let i = 0;
  let result = '';
  for (const char of format) {
    if (i >= digits.length) break;
    result += /[YMDHm]/.test(char) ? digits[i++] : char;
  }
  return result;
}

function SinglePicker({ timeOnly = false, showTime, value, defaultValue, onChange, disabled, size,
  defaultOpen, format = timeOnly ? 'HH:mm' : showTime ? 'DD.MM.YYYY HH:mm' : 'DD.MM.YYYY',
  suffixIcon, placeholder, status, id, style, className, background = 'white', minDate, maxDate, ...aria
}: Single & { timeOnly?: boolean }) {
  const [local, setLocal] = useState(defaultValue);
  const selected = value === undefined ? local : value;
  const [open, setOpen] = useState(!!defaultOpen);
  const [draft, setDraft] = useState<string>();
  const [invalid, setInvalid] = useState(false);
  const [pending, setPending] = useState<Dayjs>();
  const input = useRef<HTMLInputElement>(null);
  const popup = useId();
  const current = pending ?? selected ?? minDate ?? (maxDate?.isBefore(dayjs()) ? maxDate : dayjs().startOf('day'));
  const text = draft ?? selected?.format(format) ?? '';
  const toggle = (next: boolean) => {
    if (disabled) return;
    setOpen(next);
    if (!next) { setPending(undefined); if (!incomplete) setDraft(undefined); else setInvalid(true); }
  };
  const commit = (next: Dayjs | null) => {
    if (value === undefined) setLocal(next);
    onChange?.(next);
  };
  const finish = (date: Dayjs | null) => {
    setInvalid(false);
    setDraft(undefined);
    commit(date);
    setPending(undefined);
    setOpen(false);
    input.current?.focus();
  };
  const type = (raw: string) => {
    const next = mask(raw, format);
    setInvalid(false);
    setDraft(next);
    if (!next) { commit(null); setPending(undefined); return; }
    const parsed = dayjs(next, format, true);
    if (!parsed.isValid() || (minDate && parsed.isBefore(minDate, 'day')) || (maxDate && parsed.isAfter(maxDate, 'day'))) {
      setPending(undefined);
      if (selected) commit(null);
      return;
    }
    setPending(parsed);
    commit(parsed);
  };
  const incomplete = Boolean(draft && draft !== selected?.format(format));
  return <Popover open={open && !disabled} onOpenChange={toggle}>
    <PopoverAnchor asChild>
      <InputGroup className={cn('sv-picker', className)} style={style} data-size={size}
        data-field-background={background} aria-invalid={invalid || status === 'error' || aria['aria-invalid']} data-open={open}>
        <InputGroupInput {...aria} ref={input} id={id} disabled={disabled} autoComplete="off" inputMode="numeric"
          placeholder={placeholder ?? (timeOnly ? 'ЧЧ:ММ' : showTime ? 'ДД.ММ.ГГГГ ЧЧ:ММ' : 'ДД.ММ.ГГГГ')}
          aria-invalid={invalid || status === 'error' || aria['aria-invalid']} aria-haspopup="dialog" aria-expanded={open}
          onClick={() => toggle(true)} value={text} onChange={e => type(e.target.value)} onBlur={() => { if (incomplete) setInvalid(true); else setDraft(undefined); }}
          onKeyDown={e => {
            if (e.key === 'ArrowDown') {
              e.preventDefault(); toggle(true);
              requestAnimationFrame(() => document.getElementById(popup)?.querySelector<HTMLButtonElement>('[tabindex="0"], .sv-clock [aria-pressed=true]')?.focus());
            }
            if (open && (e.key === 'Enter' || e.key === 'Escape')) {
              e.preventDefault(); e.stopPropagation(); toggle(false);
            }
          }} />
        {text && !disabled && <InputGroupButton aria-label="Очистить"
          onMouseDown={e => e.preventDefault()} onClick={() => finish(null)}><X /></InputGroupButton>}
        <InputGroupButton aria-label={timeOnly ? 'Выбрать время' : 'Выбрать дату'}
          disabled={disabled} onClick={() => toggle(!open)}>{suffixIcon ?? (timeOnly ? <Clock /> : <CalendarDays />)}</InputGroupButton>
      </InputGroup>
    </PopoverAnchor>
    {invalid && <div role="alert" className="sv-form-error">{timeOnly ? 'Проверьте время' : 'Проверьте дату'}</div>}
    <PopoverContent variant="field" id={popup} className="sv-picker-popup" align="start" sideOffset={4} collisionPadding={8}
      aria-label={timeOnly ? 'Время' : 'Календарь'} onOpenAutoFocus={e => e.preventDefault()}
      onCloseAutoFocus={e => e.preventDefault()}
      onInteractOutside={e => { if (input.current?.parentElement?.contains(e.target as Node)) e.preventDefault(); }}>
      <div className="sv-picker-panels">
        {!timeOnly && <Calendar key={selected?.format('YYYY-MM-DD')} value={pending ?? selected} minDate={minDate} maxDate={maxDate}
          onPick={d => showTime ? setPending(d.hour(current.hour()).minute(current.minute())) : finish(d)} />}
        {(timeOnly || showTime) && <TimeColumns value={current} onPick={setPending} />}
      </div>
      {(timeOnly || showTime) && <Button type="button" size="sm" onClick={() => finish(current.second(0).millisecond(0))}>Готово</Button>}
    </PopoverContent>
  </Popover>;
}

export function DatePicker(props: Single) { return <SinglePicker {...props} />; }
export function TimePicker(props: Single) { return <SinglePicker {...props} timeOnly />; }

type Period = [Dayjs | null, Dayjs | null];
export function DateRangePicker({ value, defaultValue, onChange, format = 'DD.MM.YYYY', defaultOpen,
  disabled, minDate, maxDate, size = 'large', background = 'white', status, className, style, id,
  placeholder = ['От', 'До'], ...aria }: Common & {
    value?: Period | null; defaultValue?: Period; onChange?: (period: Period | null) => void; placeholder?: [string, string];
  }) {
  const [local, setLocal] = useState<Period>(defaultValue ?? [null, null]);
  const [open, setOpen] = useState(!!defaultOpen);
  const [start, end] = value === undefined ? local : value ?? [null, null];
  const anchor = useRef<HTMLDivElement>(null);
  const change = (next: Period) => {
    if (value === undefined) setLocal(next);
    onChange?.(next[0] || next[1] ? next : null);
  };
  return <Popover open={open && !disabled} onOpenChange={setOpen}>
    <PopoverAnchor asChild>
      <InputGroup {...aria} role="group" id={id} ref={anchor} data-size={size} style={style} className={cn('sv-period', className)}
        data-open={open} data-field-background={background} aria-invalid={status === 'error' || aria['aria-invalid']}>
        {[start, end].map((date, i) => <div key={i}>
          <button type="button" data-filled={!!date} disabled={disabled} onClick={() => setOpen(true)} aria-expanded={open}
            aria-label={(i ? 'Конец периода' : 'Начало периода') + (date ? ' ' + date.format(format) : '')}>
            {(!date || size === 'large') && <span>{placeholder[i]}</span>}
            {date?.format(format)}
          </button>
          <InputGroupButton disabled={disabled}
            aria-label={(date ? 'Очистить' : 'Выбрать') + (i ? ' конец периода' : ' начало периода')}
            onClick={() => date ? change(i ? [start, null] : [null, end]) : setOpen(true)}>
            {date ? <X /> : <CalendarDays />}
          </InputGroupButton>
        </div>)}
      </InputGroup>
    </PopoverAnchor>
    <PopoverContent variant="field" className="sv-picker-popup" aria-label="Выбор периода" align="start" sideOffset={4} collisionPadding={8}
      onInteractOutside={event => { if (anchor.current?.contains(event.target as Node)) event.preventDefault(); }}>
      <Calendar value={start ?? end} start={start} end={end} minDate={minDate} maxDate={maxDate} onPick={date => {
        if (!start && !end || start && end) { change([date, null]); return; }
        const other = (start ?? end)!;
        change(date.isBefore(other) ? [date, other] : [other, date]);
        setOpen(false);
        anchor.current?.querySelector('button')?.focus();
      }} />
    </PopoverContent>
  </Popover>;
}

