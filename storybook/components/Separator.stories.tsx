import type { Meta, StoryObj } from '@storybook/react-vite';
import { Separator } from '@/components/ui/separator';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Layout/Separator',
  id: 'layout-separator',
  component: Separator,
  tags: ['autodocs'],
  parameters: {
    design: figmaDesignsFor('layout-separator--default'),
    docs: { description: { component: 'Разделяет соседние элементы горизонтальной или вертикальной линией.' } },
    sourceFiles: ['src/components/ui/separator.tsx'],
  },
  args: { orientation: 'horizontal' },
  argTypes: { orientation: { control: 'select', options: ['horizontal', 'vertical'] } },
  render: (args) => (
    <div className="flex h-16 max-w-sm items-center justify-center"><Separator {...args} /></div>
  ),
} satisfies Meta<typeof Separator>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Separator' };
