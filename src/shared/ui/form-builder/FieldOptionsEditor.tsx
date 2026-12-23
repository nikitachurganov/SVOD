import { Switch } from '@/components/ui/fields/choices';
import { Plus, X } from 'lucide-react';
import { IconButton } from '@/components/ui/icon-button';
import { AppButton } from '@/shared/ui/AppButton';
import { AutoGrowInput } from './AutoGrowInput';
import type { FieldOption } from '../../types/form-builder.types';
import { createOtherOption } from '../../utils/choiceField.utils';

interface FieldOptionsEditorProps {
  fieldType: 'radio' | 'checkbox' | 'dropdown';
  options: FieldOption[];
  onChange: (options: FieldOption[]) => void;
}

export const FieldOptionsEditor = ({ fieldType, options, onChange }: FieldOptionsEditorProps) => {
  const regularOptions = options.filter((option) => !option.isOther);
  const otherOption = options.find((option) => option.isOther);

  const handleAdd = () => {
    onChange([
      ...regularOptions,
      { id: crypto.randomUUID(), label: `Вариант ${regularOptions.length + 1}` },
      ...(otherOption ? [otherOption] : []),
    ]);
  };

  return (
    <div className="flex flex-col gap-1">
      {regularOptions.map((option) => (
        <div
          key={option.id}
          className="flex min-h-[var(--app-control-md)] min-w-0 items-center gap-2 rounded-[var(--control-md-radius)] bg-secondary pl-4 pr-1 transition-colors hover:bg-[var(--surface-02-hover)] active:bg-[var(--surface-02-pressed)]"
        >
          {fieldType !== 'dropdown' && (
            <input type={fieldType} disabled aria-hidden="true" className="pointer-events-none m-0 shrink-0" />
          )}
          <AutoGrowInput
            value={option.label}
            placeholder="Вариант"
            onChange={(label) => onChange(options.map((item) => item.id === option.id ? { ...item, label } : item))}
            className="min-w-0 flex-1 border-0 bg-transparent text-foreground focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-[var(--ring)]"
          />
          <IconButton
            variant="ghost"
            size="sm"
            onClick={() => onChange(options.filter((item) => item.id !== option.id))}
            disabled={regularOptions.length <= 1}
            aria-label={`Удалить вариант ${option.label}`}
          >
            <X aria-hidden="true" className="size-3" />
          </IconButton>
        </div>
      ))}
      <div className="mt-1 flex flex-col items-start gap-1">
        <AppButton size="small" icon={<Plus aria-hidden="true" />} onClick={handleAdd}>
          Добавить вариант
        </AppButton>
        <label className="flex items-center gap-2 text-[13px]">
          <Switch size="small" checked={Boolean(otherOption)} onChange={() => {
            onChange(otherOption ? regularOptions : [...options, createOtherOption()]);
          }} />
          Вариант «Другое»
        </label>
      </div>
    </div>
  );
};


