import type { Meta, StoryObj } from '@storybook/react-vite';
import { useId, useState } from 'react';
import { AutoGrowInput } from '@/shared/ui/form-builder/AutoGrowInput';
import { FieldLabel } from '@/shared/ui/form-builder/FieldLabel';
import { figmaDesignsFor } from '../figma';
import { fieldBackgroundControl } from '../component-docs/fieldBackground';
import type { FieldBackground } from '@/shared/ui/fieldBackground';

type TextareaArgs = { label: string; required: boolean; question: boolean; initialValue?: string; disabled?: boolean; invalid?: boolean; background?: FieldBackground; fixedRows?: number };

function TextareaExample({ label, required, question, initialValue = '', disabled, invalid, background, fixedRows }: TextareaArgs) {
  const [value, setValue] = useState(initialValue);
  const id = useId();
  return <div className="max-w-lg">
    <FieldLabel label={label} htmlFor={id} required={required} question={question} />
    <AutoGrowInput id={id} value={value} onChange={setValue} multiline fixedRows={fixedRows} required={required} disabled={disabled} aria-invalid={invalid} background={background}
      placeholder="Что можно улучшить?" className="sv-field min-h-[var(--app-field-height)] w-full px-[var(--app-field-padding)] py-2" />
  </div>;
}

const meta = {
  title: 'Form/Textarea',
  id: 'form-textarea',
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'По умолчанию поле растёт по мере ввода. Параметр fixedRows задаёт число видимых строк и включает прокрутку при переполнении.' } },
    sourceFiles: ['src/shared/ui/form-builder/AutoGrowInput.tsx', 'src/shared/ui/form-builder/FieldLabel.tsx'],
    design: figmaDesignsFor('form-textarea--default'),
  },
  args: { background: 'white', label: 'Комментарий', required: false, question: false },
  argTypes: {
    background: { name: 'Фон поля', ...fieldBackgroundControl },
    label: { name: 'Подпись', control: 'text' },
    required: { name: 'Обязательное поле', control: 'boolean' },
    question: { name: 'Оформление вопроса', control: 'boolean' },
  },
  render: (args) => <TextareaExample {...args} />,
} satisfies Meta<TextareaArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Textarea' };
export const FourRows: Story = {
  name: 'Четыре строки с прокруткой',
  args: { label: 'Тема, цель и аудитория опроса', fixedRows: 4, initialValue: 'Опрос о доставке\nХотим узнать мнение клиентов.\nУдобно ли выбрать время?\nВовремя ли приехал курьер?\nЧто стоит улучшить?' },
};
export const Required: Story = { name: 'Обязательный вопрос', args: { label: 'Что можно улучшить?', required: true, question: true } };
