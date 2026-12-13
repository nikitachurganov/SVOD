import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import * as Popover from '@/components/ui/popover';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Overlays/Popover',
  id: 'overlays-popover',
  tags: ['autodocs'],
  parameters: {
    design: figmaDesignsFor('overlays-popover--default'),
    docs: { description: { component: 'Открывает небольшой блок с интерактивным содержимым рядом с кнопкой.' } },
    sourceFiles: ['src/components/ui/popover.tsx'],
  },
  args: { initialOpen: false },
  render: ({ initialOpen }) => (
    <Popover.Popover open={initialOpen || undefined}>
        <Popover.PopoverTrigger asChild><Button variant="outline">Показать настройки</Button></Popover.PopoverTrigger>
        <Popover.PopoverContent><Label htmlFor="limit">Лимит ответов</Label><Input id="limit" type="number" defaultValue={50} /></Popover.PopoverContent>
    </Popover.Popover>
  ),
} satisfies Meta<{ initialOpen?: boolean }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Popover' };
