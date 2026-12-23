import { useId } from 'react';
import { FieldLabel } from '@/components/ui/field-label';
import dayjs from 'dayjs';
import { figmaDesignsFor } from '../figma';
import { sizeControl } from '../sizeControl';
import { fieldBackgroundControl } from '../component-docs/fieldBackground';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { TimePicker } from '@/components/ui/pickers';

type Args = React.ComponentProps<typeof TimePicker> & { filled?: boolean };

function PickerExample({ filled, ...args }: Args) {
  const id = useId();
  return <div className="w-[280px] max-w-full">
    <FieldLabel htmlFor={id} size={args.size} label="Время начала">
      <TimePicker key={String(filled)} id={id} defaultValue={filled ? dayjs('2026-09-25T13:47') : undefined} {...args} />
    </FieldLabel>
  </div>;
}

const meta = {
  title: 'Form/TimePicker',
  id: 'form-timepicker',
  component: TimePicker,
  tags: ['autodocs'],
  parameters: {
    design: figmaDesignsFor('form-timepicker--default'),
    sourceFiles: ['src/components/ui/pickers.tsx', 'src/components/ui/field-label.tsx'],
    docs: { description: { component: 'Время начала. Формат ввода — HH:mm.' } },
  },
  args: { format: 'HH:mm', size: 'middle', disabled: false, background: 'white', filled: false },
  argTypes: {
    size: sizeControl,
    background: { name: 'Фон поля', ...fieldBackgroundControl },
    filled: { name: 'Заполнено', control: 'boolean' },
  },
  render: (args: Args) => <PickerExample {...args} />,
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'TimePicker' };
export const Open: Story = { parameters: { design: figmaDesignsFor('form-timepicker--open') }, name: 'Открыто', args: { defaultOpen: true } };
export const Invalid: Story = { parameters: { design: figmaDesignsFor('form-timepicker--invalid') }, name: 'Ошибка', args: { status: 'error' } };
export const Disabled: Story = { parameters: { design: figmaDesignsFor('form-timepicker--disabled') }, name: 'Недоступно', args: { disabled: true } };
