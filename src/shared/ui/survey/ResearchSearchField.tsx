import { useRef } from 'react';
import { Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface Props {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  clearable?: boolean;
}

export const ResearchSearchField = ({ id, value, onChange, className, clearable = false }: Props) => {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className={cn('relative min-w-0', className)} role="search" aria-label="Поиск тестов">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <Input
        ref={inputRef}
        id={id}
        aria-label="Поиск теста по названию"
        placeholder="Поиск по названию"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn('h-9 rounded-lg pl-8 text-sm', clearable && 'pr-8')}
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
