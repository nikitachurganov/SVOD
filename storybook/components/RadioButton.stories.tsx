import type { Meta, StoryObj } from '@storybook/react-vite';
import { Radio } from 'antd';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Form/RadioButton',
  id: 'form-radiobutton',
  component: Radio.Group,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Позволяет выбрать один вариант из группы.' } },
    sourceFiles: [],
    design: figmaDesignsFor('form-radiobutton--default'),
  },
  args: { disabled: false },
  render: (args) => (
    <Radio.Group defaultValue="anon" {...args} aria-label="Тип ответа" options={[
      { value: 'anon', label: 'Анонимно' }, { value: 'named', label: 'С именем' },
    ]} />
  ),
} satisfies Meta<typeof Radio.Group>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'RadioButton' };

export const Disabled: Story = { name: 'Недоступно', args: { disabled: true } };
