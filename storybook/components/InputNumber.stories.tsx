import { useId, useState, type ComponentProps } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { InputNumber } from '@/components/ui/fields/text';
import { FieldLabel } from '@/components/ui/field-label';
import { sizeControl } from '../sizeControl';

function Example({ value, ...props }: ComponentProps<typeof InputNumber>) {
  const [number, setNumber] = useState(value);
  const id = useId();
  return (
    <div className="w-[280px] max-w-full">
      <FieldLabel htmlFor={id} size={props.size} label="Количество гостей">
        <InputNumber id={id} {...props} value={number} onChange={setNumber} />
      </FieldLabel>
    </div>
  );
}

const meta = {
  title: 'Form/InputNumber',
  id: 'form-inputnumber',
  component: InputNumber,
  tags: ['autodocs'],
  parameters: { sourceFiles: ['src/components/ui/fields/text.tsx'] },
  args: { size: 'middle', placeholder: 'Введите число', min: 0, precision: 0, controls: true },
  argTypes: { size: sizeControl },
  render: args => <Example {...args} />,
} satisfies Meta<typeof InputNumber>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: 'Число' };
export const Filled: Story = { name: 'Заполнено', args: { value: 3 } };
export const Invalid: Story = { name: 'Ошибка', args: { 'aria-invalid': true } };
export const Disabled: Story = { name: 'Недоступно', args: { disabled: true, value: 2 } };
