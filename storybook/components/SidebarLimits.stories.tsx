import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router-dom';
import { SidebarLimitsCard } from '@/components/layout/SidebarLimits';
import { TooltipProvider } from '@/components/ui/tooltip';
import { formatTokens } from '@/components/billing/billingFormat';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Layout/SidebarLimits',
  id: 'layout-sidebarlimits',
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Карточка показывает остаток по тарифу, долю расхода и дату сброса. В свёрнутой панели наведите курсор на кольцо, чтобы узнать остаток в процентах. Нажмите, чтобы открыть карточку.' } },
    sourceFiles: ['src/components/layout/SidebarLimits.tsx'],
    design: figmaDesignsFor('layout-sidebarlimits--default'),
  },
  decorators: [(Story) => <TooltipProvider><Story /></TooltipProvider>],
  args: { plan: 'Бесплатный', usedPercent: 0, reset: 'Сброс 27 дек.', collapsed: false },
  argTypes: {
    plan: { name: 'Тариф' },
    usedPercent: { name: 'Израсходовано, %', control: { type: 'range', min: 0, max: 100, step: 1 } },
    reset: { name: 'Сброс' },
    collapsed: { name: 'Панель свёрнута' },
  },
  render: ({ plan, usedPercent, reset, collapsed }) => (
    <MemoryRouter>
      <div className="w-fit rounded-xl bg-[var(--primitive-background-canvas)] p-3">
        <SidebarLimitsCard
          className={collapsed ? undefined : 'w-60'}
          collapsed={collapsed}
          plan={plan}
          rows={[{
            label: 'Токены ИИ',
            monthly: true,
            left: formatTokens(150_000 * (100 - usedPercent) / 100),
            usedPercent,
            reset: reset || null,
            warn: usedPercent >= 80,
          }]}
        />
      </div>
    </MemoryRouter>
  ),
} satisfies Meta<{ plan: string; usedPercent: number; reset: string; collapsed: boolean }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Лимиты тарифа' };
export const Collapsed: Story = { name: 'Свёрнутая панель', args: { collapsed: true, usedPercent: 10 } };
