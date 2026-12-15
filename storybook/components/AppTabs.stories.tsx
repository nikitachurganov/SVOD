import type { Meta, StoryObj } from '@storybook/react-vite';
import { AppTabs } from '@/shared/ui/AppTabs';
import type { TabsSize } from '@/components/ui/tabs';
import { sizeControl } from '../sizeControl';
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
  args: { size: 'middle' },
  argTypes: {
    size: sizeControl,
    selected: { name: 'Выбор', options: ['overview', 'form'], control: 'select' },
    presentation: { name: 'Оформление', options: ['plate', 'line'], control: 'select' },
  },
  parameters: {
    design: figmaDesignsFor('navigation-apptabs--default'),
    docs: { description: { component: 'Вкладки панели поддерживают оформление с подложкой и подчёркиванием.' } },
    sourceFiles: ['src/shared/ui/AppTabs.tsx'],
  },
  render: ({ size, presentation, selected }) => presentation ? (
    <AppTabs key={selected} size={size} items={items} variant={presentation} defaultActiveKey={selected} />
  ) : (
    <div className="grid gap-8">
      <AppTabs size={size} items={items} variant="plate" />
      <AppTabs size={size} items={items} variant="line" defaultActiveKey="form" />
    </div>
  ),
} satisfies Meta<{ size?: TabsSize; presentation?: 'plate' | 'line'; selected?: string }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'AppTabs' };
