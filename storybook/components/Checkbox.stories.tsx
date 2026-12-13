import type { Meta, StoryObj } from '@storybook/react-vite';
import { Checkbox } from 'antd';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Form/Checkbox',
  id: 'form-checkbox',
  component: Checkbox,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Позволяет независимо включить или выключить один параметр.' } },
    sourceFiles: [],
    design: figmaDesignsFor('form-checkbox--default'),
  },
  args: { disabled: false },
  render: (args) => (
    <Checkbox {...args}>Включить в отчёт</Checkbox>
  ),
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Checkbox' };

export const Disabled: Story = { name: 'Недоступно', args: { disabled: true } };
