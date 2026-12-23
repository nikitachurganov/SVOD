import type { ComponentProps, ReactNode } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type OptionsSelectProps<T extends string | number> = Omit<ComponentProps<typeof SelectTrigger>, 'value' | 'defaultValue' | 'onChange' | 'children'> & {
  options?: readonly { value: T; label: ReactNode; disabled?: boolean }[];
  value?: T | null;
  placeholder?: ReactNode;
  onChange?: (value: T) => void;
};

// Radix reserves the empty string for clearing the selection. A filter may use it for "all".
const keyOf = (value: string | number) => typeof value + ':' + value;

export function OptionsSelect<T extends string | number>({
  options = [], value, placeholder, onChange, disabled, ...trigger
}: OptionsSelectProps<T>) {
  return (
    <Select disabled={disabled} value={value == null ? '' : keyOf(value)} onValueChange={(key) => {
      const item = options.find((option) => keyOf(option.value) === key);
      if (item) onChange?.(item.value);
    }}>
      <SelectTrigger className="w-full" {...trigger}>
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
}
