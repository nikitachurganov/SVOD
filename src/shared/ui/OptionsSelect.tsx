import type { ComponentProps, ReactNode } from 'react';
import { X } from 'lucide-react';
import { InputGroupButton } from '@/components/ui/input-group';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type OptionsSelectProps<T extends string | number> = Omit<ComponentProps<typeof SelectTrigger>, 'value' | 'defaultValue' | 'onChange' | 'children'> & {
  options?: readonly { value: T; label: ReactNode; disabled?: boolean }[];
  value?: T | null;
  placeholder?: ReactNode;
  onClear?: () => void;
  onChange?: (value: T) => void;
};

// Radix reserves the empty string for clearing the selection. A filter may use it for "all".
const keyOf = (value: string | number) => typeof value + ':' + value;

export function OptionsSelect<T extends string | number>({
  options = [], value, placeholder, onChange, onClear, disabled, className, ...trigger
}: OptionsSelectProps<T>) {
  const empty = value == null || (value === '' && !options.some(option => option.value === ''));
  const clearable = onClear && !disabled && !empty;
  const select = (
    <Select disabled={disabled} value={empty ? '' : keyOf(value)} onValueChange={(key) => {
      const item = options.find((option) => keyOf(option.value) === key);
      if (item) onChange?.(item.value);
    }}>
      <SelectTrigger className={cn('w-full', clearable && 'sv-select-clearable', className)} {...trigger}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent position="popper" align="start">
        {options.map((option) => (
          <SelectItem key={keyOf(option.value)} value={keyOf(option.value)} disabled={option.disabled}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
  if (!onClear) return select;
  return (
    <div className="relative">
      {select}
      {clearable && <InputGroupButton className="absolute end-10 top-1/2 -translate-y-1/2" aria-label="Очистить выбор" onClick={event => {
        event.currentTarget.parentElement?.querySelector<HTMLButtonElement>('[role=combobox]')?.focus();
        onClear();
      }}>
        <X />
      </InputGroupButton>}
    </div>
  );
}
