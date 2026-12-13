import type { Meta, StoryObj } from '@storybook/react-vite';
import { Switch } from 'antd';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Form/Switch',
  id: 'form-switch',
  component: Switch,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Переключает настройку между двумя состояниями.' } },
    sourceFiles: [],
    design: figmaDesignsFor('form-switch--default'),
  },
  args: { disabled: false },
  render: (args) => (
    <Switch aria-label="Сбор ответов" {...args} />
  ),
} satisfies Meta<typeof Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Switch' };

export const Disabled: Story = { name: 'Недоступно', args: { disabled: true } };
