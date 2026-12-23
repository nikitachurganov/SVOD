import type { Meta, StoryObj } from '@storybook/react-vite';
import { Switch } from '@/components/ui/fields/choices';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Form/Switch',
  id: 'form-switch',
  component: Switch,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Переключает настройку между двумя состояниями.' } },
    sourceFiles: ['src/components/ui/fields/choices.tsx', 'src/components/ui/switch.tsx'],
    design: figmaDesignsFor('form-switch--default'),
  },
  args: { disabled: false, size: 'middle' },
  argTypes: { size: { name: 'Размер', control: 'radio', options: ['small', 'middle'] } },
  render: (args) => (
    <Switch aria-label="Сбор ответов" {...args} />
  ),
} satisfies Meta<typeof Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Switch' };

export const Disabled: Story = { name: 'Недоступно', args: { disabled: true } };
