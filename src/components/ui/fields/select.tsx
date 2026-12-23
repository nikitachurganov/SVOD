import { InputGroup, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { useId, useRef, useState, type AriaAttributes, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { Check, ChevronDown, LoaderCircle, X } from 'lucide-react';
import type { FieldSize } from '@/shared/ui/fieldSize';
import { cn } from '@/lib/utils';

interface Option<T> { value: T; label: ReactNode; disabled?: boolean; title?: string }
interface SelectProps<T> extends AriaAttributes {
  id?: string;
  className?: string;
  style?: CSSProperties;
  size?: FieldSize;
  options?: readonly (Option<T> | { label: ReactNode; options: Option<T>[] })[];
  value?: T | null;
  placeholder?: string;
  disabled?: boolean;
  loading?: boolean;
  allowClear?: boolean;
  status?: 'error';
  suffixIcon?: ReactNode;
  notFoundContent?: ReactNode;
  showSearch?: boolean | { onSearch?: (text: string) => void; filterOption?: false; optionFilterProp?: 'label' };
  optionLabelProp?: 'title';
  optionFilterProp?: 'label';
  popupMatchSelectWidth?: boolean;
  virtual?: boolean;
  labelRender?: (option: Option<T>) => ReactNode;
  onSearch?: (text: string) => void;
  onChange?: (value: T) => void;
  onClear?: () => void;
}

type Key = string | number;

export function Select<T extends Key>({
  id, className, style, value, options: items = [], size, disabled, placeholder, loading, allowClear, suffixIcon,
  showSearch, optionLabelProp, optionFilterProp: _filter, onSearch, onChange, onClear, labelRender, status,
  notFoundContent, popupMatchSelectWidth = true, virtual, freeText, ...aria
}: SelectProps<T> & { freeText?: (text: string) => void }) {
  const options = items.flatMap(item => 'options' in item
    ? item.options.map(option => ({ ...option, group: item.label }))
    : [{ ...item, group: undefined }]);
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const [limit, setLimit] = useState(100);
  const search = typeof showSearch === 'object' ? showSearch.onSearch ?? onSearch : onSearch;
  const external = !!onSearch || (typeof showSearch === 'object' && showSearch.filterOption === false);
  const selected = options.find(item => item.value === value);
  const label = selected ? labelRender?.(selected) ?? (optionLabelProp ? selected.title : selected.label) : value;
  const matches = !query || external ? options : options.filter(item =>
    String(item.label).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const visible = virtual ? matches.slice(0, limit) : matches;
  const active = visible[cursor]?.disabled ? visible.findIndex(item => !item.disabled) : Math.min(cursor, visible.length - 1);

  const toggle = (next: boolean) => {
    if (disabled) return;
    if (!next && query && onSearch) onSearch('');
    setQuery(next && freeText ? String(value ?? '') : '');
    setOpen(next);
    const index = options.findIndex(item => item.value === value);
    setCursor(next && !showSearch ? Math.max(0, index) : 0);
    setLimit(100);
  };
  const pick = (option: Option<T>) => {
    if (option.disabled) return;
    onChange?.(option.value);
    toggle(false);
    input.current?.focus();
  };
  const keys = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape' && open) {
      event.stopPropagation();
      event.preventDefault();
      toggle(false);
    } else if (event.key === 'Enter' || (event.key === ' ' && !showSearch)) {
      event.preventDefault();
      if (!open) toggle(true);
      else if (visible[active]) pick(visible[active]);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) { toggle(true); return; }
      const step = event.key === 'ArrowDown' ? 1 : -1;
      for (let i = active + step; i >= 0 && i < matches.length; i += step) {
        if (matches[i].disabled) continue;
        if (i >= limit) setLimit(i + 100);
        setCursor(i);
        requestAnimationFrame(() => document.getElementById(listId + '-' + i)?.scrollIntoView({ block: 'nearest' }));
        break;
      }
    }
  };

  return <Popover open={open && !disabled} onOpenChange={toggle}>
    <PopoverAnchor asChild>
      <InputGroup className={cn('sv-combo', className)} data-size={size} style={style}
        data-open={open} aria-invalid={status === 'error' || aria['aria-invalid']}
        onClick={() => { input.current?.focus(); toggle(!open); }}>
        <div className="sv-combo-text">
          {(!open || !showSearch) && <span aria-hidden data-placeholder={label == null || label === ''}>
            {label == null || label === '' ? placeholder : label}
          </span>}
          <InputGroupInput {...aria} ref={input} id={id} role="combobox" autoComplete="off" disabled={disabled}
            aria-label={aria['aria-label'] ?? placeholder} aria-expanded={open} aria-controls={open ? listId : undefined}
            aria-activedescendant={open && active >= 0 ? listId + '-' + active : undefined}
            aria-autocomplete={showSearch ? 'list' : 'none'} readOnly={!showSearch}
            value={open && showSearch ? query : typeof label === 'string' || typeof label === 'number' ? label : ''}
            data-editing={open && !!showSearch} onKeyDown={keys}
            onClick={e => { if (open && showSearch) e.stopPropagation(); }}
            onChange={e => {
              const next = e.target.value;
              setOpen(true); setQuery(next); setCursor(0); setLimit(100);
              search?.(next); freeText?.(next);
            }} />
        </div>
        {allowClear && value != null && value !== '' && !disabled && (
          <InputGroupButton aria-label="Очистить выбор" onMouseDown={e => e.preventDefault()}
            onClick={e => { e.stopPropagation(); onClear?.(); toggle(false); input.current?.focus(); }}><X /></InputGroupButton>
        )}
        {loading ? <LoaderCircle className="animate-spin" /> : suffixIcon ?? <ChevronDown className="sv-chevron" />}
      </InputGroup>
    </PopoverAnchor>
    <PopoverContent variant="field" align="start" sideOffset={4} collisionPadding={8}
      className="sv-options" data-match={popupMatchSelectWidth}
      role="listbox" id={listId} onOpenAutoFocus={e => e.preventDefault()} onCloseAutoFocus={e => e.preventDefault()}
      onInteractOutside={e => { if (input.current?.closest('.sv-combo')?.contains(e.target as Node)) e.preventDefault(); }}
      onScroll={e => {
        const box = e.currentTarget;
        if (virtual && limit < matches.length && box.scrollHeight - box.scrollTop - box.clientHeight < 60) setLimit(limit + 100);
      }}>
      {!visible.length && <div className="sv-empty">{notFoundContent ?? 'Нет вариантов'}</div>}
      {visible.map((option, i) => <div key={i + ':' + option.value} id={listId + '-' + i}
        role="option" aria-selected={value === option.value} aria-disabled={option.disabled}
        data-active={active === i} onMouseDown={e => e.preventDefault()} onClick={() => pick(option)}>
        <span>{option.group && option.group !== visible[i - 1]?.group && <small className="sv-option-group">{option.group}</small>}{option.label}</span>{value === option.value && <Check size={18} />}
      </div>)}
    </PopoverContent>
  </Popover>;
}

export function AutoComplete({ onSelect, onChange, ...props }: SelectProps<string> & { onSelect?: (value: string) => void }) {
  return <Select {...props} showSearch freeText={onChange} onChange={onSelect} />;
}

