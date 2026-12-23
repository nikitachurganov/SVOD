import type { Meta, StoryObj } from '@storybook/react-vite';
import { Checkbox } from '@/components/ui/fields/choices';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Form/Checkbox',
  id: 'form-checkbox',
  component: Checkbox,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Позволяет независимо включить или выключить один параметр.' } },
    sourceFiles: ['src/components/ui/fields/choices.tsx', 'src/components/ui/checkbox.tsx'],
    design: figmaDesignsFor('form-checkbox--default'),
  },
  args: { disabled: false, size: 'middle' },
  argTypes: { size: { name: 'Размер', control: 'radio', options: ['middle', 'large'] } },
  render: (args) => (
    <form><Checkbox name="report" {...args}>Включить в отчёт</Checkbox></form>
  ),
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Checkbox' };

export const Checked: Story = { name: 'Отмечен', args: { defaultChecked: true } };
export const Indeterminate: Story = { name: 'Частичный выбор', args: { indeterminate: true } };
export const Disabled: Story = { name: 'Недоступно', args: { disabled: true } };

export const Large: Story = { name: "Большой", render: () => <Checkbox size="large" defaultChecked>Согласен</Checkbox> };
