import type { Meta, StoryObj } from '@storybook/react-vite';
import { AppTabs } from '@/shared/ui/AppTabs';
import { figmaDesignsFor } from '../figma';

const items = [
  { key: 'overview', label: 'Обзор', children: 'Общая информация о тесте' },
  { key: 'form', label: 'Анкета', children: 'Вопросы и настройки формы' },
  { key: 'responses', label: 'Ответы', disabled: true },
];

const meta = {
  title: 'Navigation/AppTabs',
  id: 'navigation-apptabs',
  tags: ['autodocs'],
  parameters: {
    design: figmaDesignsFor('navigation-apptabs--default'),
    docs: { description: { component: 'Вкладки панели поддерживают оформление с подложкой и подчёркиванием.' } },
    sourceFiles: ['src/shared/ui/AppTabs.tsx'],
  },
  render: ({ presentation, selected }) => presentation ? (
    <AppTabs items={items} variant={presentation} defaultActiveKey={selected} />
  ) : (
    <div className="grid gap-8">
      <AppTabs items={items} variant="plate" />
      <AppTabs items={items} variant="line" defaultActiveKey="form" />
    </div>
  ),
} satisfies Meta<{ presentation?: 'plate' | 'line'; selected?: string }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'AppTabs' };
