import dayjs from 'dayjs';
import { figmaDesignsFor } from '../figma';
import { sizeControl } from '../sizeControl';
import { fieldBackgroundControl } from '../component-docs/fieldBackground';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { DateRangePicker } from '@/components/ui/pickers';

type Args = React.ComponentProps<typeof DateRangePicker> & { filled?: boolean };

function PickerExample({ filled, ...args }: Args) {
  return <div className="w-[360px] max-w-full">
    <DateRangePicker key={String(filled)} aria-label="Период сбора"
      defaultValue={filled ? [dayjs('2026-09-12'), dayjs('2026-09-25')] : undefined} {...args} />
  </div>;
}

const meta = {
  title: 'Form/DateRangePicker',
  id: 'form-daterangepicker',
  component: DateRangePicker,
  tags: ['autodocs'],
  parameters: {
    design: figmaDesignsFor('form-daterangepicker--default'),
    sourceFiles: ['src/components/ui/pickers.tsx'],
    docs: { description: { component: 'Период сбора. Формат ввода — DD.MM.YYYY.' } },
  },
  args: { format: 'DD.MM.YYYY', size: 'large', disabled: false, background: 'white', filled: false },
  argTypes: {
    size: sizeControl,
    background: { name: 'Фон поля', ...fieldBackgroundControl },
    filled: { name: 'Заполнено', control: 'boolean' },
  },
  render: (args: Args) => <PickerExample {...args} />,
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'DateRangePicker' };
export const Open: Story = { parameters: { design: figmaDesignsFor('form-daterangepicker--open') }, name: 'Открыто', args: { defaultOpen: true } };
export const Invalid: Story = { parameters: { design: figmaDesignsFor('form-daterangepicker--invalid') }, name: 'Ошибка', args: { status: 'error' } };
export const Disabled: Story = { parameters: { design: figmaDesignsFor('form-daterangepicker--disabled') }, name: 'Недоступно', args: { disabled: true } };
