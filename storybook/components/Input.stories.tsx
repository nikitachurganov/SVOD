import type { Meta, StoryObj } from '@storybook/react-vite';
import { useId, type ComponentProps } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { figmaDesignsFor } from '../figma';
import { sizeControl } from '../sizeControl';
import { fieldBackgroundControl } from '../component-docs/fieldBackground';

type InputArgs = ComponentProps<typeof Input> & { label: string };

function LabeledInput({ label, id, ...props }: InputArgs) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const error = props['aria-invalid'] === true;
  return (
    <div className="grid max-w-sm gap-1">
      <Label htmlFor={inputId}>{label}</Label>
      <Input {...props} id={inputId} aria-describedby={props['aria-describedby'] ?? (error ? inputId + '-error' : undefined)} />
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
    docs: { description: { component: 'Подпись над полем объясняет, что ввести, и остаётся видимой после ввода. Нажмите на подпись, чтобы поставить курсор в поле.' } },
    sourceFiles: ['src/components/ui/input.tsx', 'src/components/ui/label.tsx'],
    design: figmaDesignsFor('form-input--default'),
  },
  args: { size: 'middle', background: 'white', label: 'Электронная почта', placeholder: 'example@mail.ru', type: 'email', disabled: false, 'aria-invalid': false },
  argTypes: {
    size: sizeControl,
    background: { name: 'Фон поля', ...fieldBackgroundControl },
    label: { name: 'Подпись', control: 'text' },
    'aria-invalid': { control: 'boolean' },
  },
  render: (args) => <LabeledInput {...args} />,
} satisfies Meta<InputArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Input' };

export const Invalid: Story = { name: 'Ошибка', args: { 'aria-invalid': true, defaultValue: 'example' } };
export const Disabled: Story = { name: 'Недоступное поле', args: { disabled: true } };
