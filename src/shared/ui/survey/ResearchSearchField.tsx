import { useRef } from 'react';
import { Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { FieldBackground } from '../fieldBackground';
import { controlSizes } from '../fieldSize';

interface Props {
  id?: string;
  'aria-label'?: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  clearable?: boolean;
  placeholder?: string;
  background?: FieldBackground;
  size?: 'sm' | 'md' | 'lg';
}

export const ResearchSearchField = ({
  id, value, onChange, className, clearable = false,
  placeholder = 'Поиск по названию', background = 'gray', size = 'sm', 'aria-label': label,
}: Props) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const fieldSize = size === 'sm' ? 'small' : size === 'lg' ? 'large' : 'middle';

  return (
    <div className={cn('sv-search relative min-w-0', controlSizes[fieldSize], className)} role="search" aria-label={label ?? 'Поиск тестов'}>
      <Search
        className="pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-muted-foreground start-[calc(var(--app-field-padding)+1px)]"
        aria-hidden="true"
      />
      <Input
        ref={inputRef}
        size={fieldSize}
        id={id}
        aria-label={label ?? 'Поиск теста по названию'}
        placeholder={placeholder}
        background={background}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn('ps-[calc(var(--app-field-padding)+1rem+var(--control-gap))]', clearable && 'pr-8', size === 'lg' && 'text-base')}
      />
      {clearable && value && (
        <Button
          type="button"
          size="icon-xs"
          variant="ghost"
          className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground"
          aria-label="Очистить поиск"
          onClick={() => { onChange(''); inputRef.current?.focus(); }}
        >
          <X className="size-3.5" aria-hidden="true" />
        </Button>
      )}
    </div>
  );
};
