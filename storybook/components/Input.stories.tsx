import type { Meta, StoryObj } from '@storybook/react-vite';
import { useId, type ComponentProps } from 'react';
import { Input } from '@/components/ui/input';
import { FieldLabel } from '@/components/ui/field-label';
import { figmaDesignsFor } from '../figma';
import { sizeControl } from '../sizeControl';
import { fieldBackgroundControl } from '../component-docs/fieldBackground';

type InputArgs = ComponentProps<typeof Input> & { label: string; filled?: boolean };

function LabeledInput({ label, id, filled, ...props }: InputArgs) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const error = props['aria-invalid'] === true;
  return (
    <div className="grid w-[280px] max-w-full gap-1">
      <FieldLabel htmlFor={inputId} label={label} size={props.size}>
        <Input key={String(filled)} defaultValue={filled ? 'anna@example.com' : error ? 'example' : ''} {...props} id={inputId} aria-describedby={props['aria-describedby'] ?? (error ? inputId + '-error' : undefined)} />
      </FieldLabel>
      {error && <span id={inputId + '-error'} className="text-xs text-destructive">Введите корректный адрес</span>}
    </div>
  );
}

const meta = {
  title: 'Form/Input',
  id: 'form-input',
  component: Input,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'В большом поле подпись поднимается при фокусе и остаётся над введённым значением. Нажмите на подпись, чтобы поставить курсор в поле.' } },
    sourceFiles: ['src/components/ui/input.tsx', 'src/components/ui/field-label.tsx'],
    design: figmaDesignsFor('form-input--default'),
  },
  args: { size: 'middle', background: 'white', label: 'Электронная почта', placeholder: 'example@mail.ru', type: 'email', disabled: false, 'aria-invalid': false },
  argTypes: {
    // The native HTML size is numeric, but Figma links use the control size names.
    size: { ...sizeControl, type: 'string' },
    filled: { name: 'Заполнено', control: 'boolean' },
    background: { name: 'Фон поля', ...fieldBackgroundControl },
    label: { name: 'Подпись', control: 'text' },
    'aria-invalid': { control: 'boolean' },
  },
  render: (args) => <LabeledInput {...args} />,
} satisfies Meta<InputArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Input' };

export const Gray: Story = { name: 'Серый фон', args: { background: 'gray' } };
export const Invalid: Story = { name: 'Ошибка', args: { 'aria-invalid': true, defaultValue: 'example' } };
export const Disabled: Story = { name: 'Недоступное поле', args: { disabled: true } };
