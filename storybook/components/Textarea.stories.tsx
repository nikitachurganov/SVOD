import type { Meta, StoryObj } from '@storybook/react-vite';
import { useId, useState } from 'react';
import { AutoGrowInput } from '@/shared/ui/form-builder/AutoGrowInput';
import { FieldLabel as QuestionLabel } from '@/shared/ui/form-builder/FieldLabel';
import { FieldLabel } from '@/components/ui/field-label';
import { figmaDesignsFor } from '../figma';
import { fieldBackgroundControl } from '../component-docs/fieldBackground';
import type { FieldBackground } from '@/shared/ui/fieldBackground';
import type { FieldSize } from '@/shared/ui/fieldSize';
import { sizeControl } from '../sizeControl';

type TextareaArgs = { size?: FieldSize; label: string; required: boolean; question: boolean; initialValue?: string; filled?: boolean; disabled?: boolean; invalid?: boolean; background?: FieldBackground; fixedRows?: number };

function TextareaExample({ size, label, required, question, initialValue = '', disabled, invalid, background, fixedRows }: TextareaArgs) {
  const [value, setValue] = useState(initialValue);
  const id = useId();
  const input = <AutoGrowInput id={id} value={value} onChange={setValue} multiline fixedRows={fixedRows} required={required} disabled={disabled} aria-invalid={invalid} background={background}
      size={size} placeholder="Что можно улучшить?" className="w-full" />;
  return <div className="w-[280px] max-w-full">
    {question || required ? <>
      <QuestionLabel label={label} htmlFor={id} required={required} question={question} />
      {input}
    </> : <FieldLabel label={label} htmlFor={id} size={size}>{input}</FieldLabel>}
  </div>;
}

const meta = {
  title: 'Form/Textarea',
  id: 'form-textarea',
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'По умолчанию поле растёт по мере ввода. Параметр fixedRows задаёт число видимых строк и включает прокрутку при переполнении.' } },
    sourceFiles: ['src/shared/ui/form-builder/AutoGrowInput.tsx', 'src/shared/ui/form-builder/FieldLabel.tsx', 'src/components/ui/field-label.tsx'],
    design: figmaDesignsFor('form-textarea--default'),
  },
  args: { size: 'middle', background: 'white', label: 'Комментарий', required: false, question: false },
  argTypes: {
    size: sizeControl,
    filled: { name: 'Заполнено', control: 'boolean' },
    invalid: { name: 'Ошибка', control: 'boolean' },
    disabled: { name: 'Недоступно', control: 'boolean' },
    background: { name: 'Фон поля', ...fieldBackgroundControl },
    label: { name: 'Подпись', control: 'text' },
    required: { name: 'Обязательное поле', control: 'boolean' },
    question: { name: 'Оформление вопроса', control: 'boolean' },
  },
  render: (args) => <TextareaExample key={String(args.filled)} initialValue={args.filled ? 'Добавить быстрый поиск по проектам' : undefined} {...args} />,
} satisfies Meta<TextareaArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Textarea' };
export const FourRows: Story = {
  name: 'Четыре строки с прокруткой',
  args: { label: 'Тема, цель и аудитория опроса', fixedRows: 4, initialValue: 'Опрос о доставке\nХотим узнать мнение клиентов.\nУдобно ли выбрать время?\nВовремя ли приехал курьер?\nЧто стоит улучшить?' },
};
export const Required: Story = { name: 'Обязательный вопрос', args: { label: 'Что можно улучшить?', required: true, question: true } };
