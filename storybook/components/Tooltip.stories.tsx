import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/ui/button';
import * as Tooltip from '@/components/ui/tooltip';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Overlays/Tooltip',
  id: 'overlays-tooltip',
  tags: ['autodocs'],
  parameters: {
    design: figmaDesignsFor('overlays-tooltip--default'),
    docs: { description: { component: 'Показывает пояснение при наведении или фокусе на элементе.' } },
    sourceFiles: ['src/components/ui/tooltip.tsx'],
  },
  args: { initialOpen: false, focused: false },
  render: ({ initialOpen, focused }) => (
    <Tooltip.TooltipProvider>
        <Tooltip.Tooltip open={initialOpen || undefined}>
          <Tooltip.TooltipTrigger asChild><Button variant="ghost" autoFocus={focused}>Справка</Button></Tooltip.TooltipTrigger>
          <Tooltip.TooltipContent>Подробнее об ограничениях тарифа</Tooltip.TooltipContent>
        </Tooltip.Tooltip>
    </Tooltip.TooltipProvider>
  ),
} satisfies Meta<{ initialOpen?: boolean; focused?: boolean }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Tooltip' };
