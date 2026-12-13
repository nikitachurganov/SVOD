import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from '@/components/ui/badge';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Information/Badge',
  id: 'information-badge',
  component: Badge,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Короткая метка обозначает состояние объекта.' } },
    sourceFiles: ['src/components/ui/badge.tsx'],
    design: figmaDesignsFor('information-badge--default'),
  },
  args: { variant: 'default', children: 'Активно' },
  argTypes: { variant: { control: 'select', options: ['default', 'secondary', 'outline', 'destructive'] } },
  render: (args) => (
    <Badge {...args} />
  ),
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Badge' };
