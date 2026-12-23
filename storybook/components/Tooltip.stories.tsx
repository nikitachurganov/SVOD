import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/ui/button';
import { AppTooltip } from '@/shared/ui/AppTooltip';
import * as Tooltip from '@/components/ui/tooltip';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Overlays/Tooltip',
  id: 'overlays-tooltip',
  tags: ['autodocs'],
  parameters: {
    design: figmaDesignsFor('overlays-tooltip--default'),
    docs: { description: { component: 'Показывает пояснение при наведении или фокусе на элементе.' } },
    sourceFiles: ['src/shared/ui/AppTooltip.tsx', 'src/components/ui/tooltip.tsx'],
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

export const Comparison: Story = {
  name: 'Навигация и ИИ-помощник',
  render: () => (
    <div className="sv-ui flex flex-wrap items-center justify-around gap-20 px-8 py-20">
      <Tooltip.TooltipProvider>
        <Tooltip.Tooltip open>
          <Tooltip.TooltipTrigger asChild><Button variant="ghost">Навигация</Button></Tooltip.TooltipTrigger>
          <Tooltip.TooltipContent sideOffset={6}>Главная</Tooltip.TooltipContent>
        </Tooltip.Tooltip>
      </Tooltip.TooltipProvider>
      <AppTooltip open title="В ответах ИИ возможны неточности">
        <Button variant="ghost">ИИ-помощник</Button>
      </AppTooltip>
    </div>
  ),
};
