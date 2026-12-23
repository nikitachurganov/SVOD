import { AutoGrowInput } from './AutoGrowInput';

interface FieldTextInputsProps {
  title: string;
  description: string;
  isTextBlock: boolean;
  onTitleChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  titleMaxLength?: number;
  descriptionMaxLength?: number;
}

export function FieldTextInputs({
  title,
  description,
  isTextBlock,
  onTitleChange,
  onDescriptionChange,
  titleMaxLength,
  descriptionMaxLength,
}: FieldTextInputsProps) {
  return (
    <div className="flex min-w-0 flex-[1_1_180px] flex-col gap-[var(--space-8px)]">
      <AutoGrowInput
        placeholder={isTextBlock ? 'Заголовок (необязательно)' : 'Напишите название'}
        value={title}
        onChange={onTitleChange}
        maxLength={titleMaxLength}
        style={{
          padding: '0 var(--space-4px)',
          fontSize: '1rem',
          fontWeight: 600,
          color: 'var(--app-text)',
          minWidth: 0,
          border: 'none',
          outline: 'none',
          background: 'transparent',
        }}
      />
      <AutoGrowInput
        placeholder={isTextBlock ? 'Текст, который увидит респондент' : 'Напишите описание'}
        value={description}
        multiline={isTextBlock}
        onChange={onDescriptionChange}
        maxLength={descriptionMaxLength}
        style={{
          padding: '0 var(--space-4px)',
          fontSize: isTextBlock ? '0.875rem' : '0.75rem',
          color: 'var(--app-text-secondary)',
          width: '100%',
          border: 'none',
          outline: 'none',
          background: 'transparent',
        }}
      />
    </div>
  );
}
