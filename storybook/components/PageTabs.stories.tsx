import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { PageTabs } from '@/shared/ui/PageTabs';
import type { TabsSize } from '@/components/ui/tabs';
import { sizeControl } from '../sizeControl';
import { figmaDesignsFor } from '../figma';

const items = [
  { key: 'overview', label: 'Обзор', children: 'Общая информация о тесте' },
  { key: 'form', label: 'Анкета', children: 'Вопросы и настройки формы' },
  { key: 'responses', label: 'Ответы', disabled: true },
];

type PageTabArgs = { size?: TabsSize; selected?: string; presentation?: 'plate' | 'line' };

function PageTabExample({ size, selected = 'overview', presentation }: PageTabArgs) {
  const [active, setActive] = useState(selected);
  return <PageTabs size={size} tabs={items} underlined={presentation === 'line'} value={active} onChange={setActive} aria-label="Разделы теста" />;
}

const meta = {
  title: 'Navigation/PageTabs',
  id: 'navigation-pagetabs',
  tags: ['autodocs'],
  args: { size: 'middle' },
  argTypes: {
    size: sizeControl,
    selected: { name: 'Выбор', options: ['overview', 'form'], control: 'select' },
    presentation: { name: 'Оформление', options: ['plate', 'line'], control: 'select' },
  },
  parameters: {
    design: figmaDesignsFor('navigation-pagetabs--default'),
    docs: { description: { component: 'Переключает раздел страницы. Активным значением управляет вызывающий компонент.' } },
    sourceFiles: ['src/shared/ui/PageTabs.tsx'],
  },
  render: (args) => <PageTabExample key={args.selected} {...args} />,
} satisfies Meta<PageTabArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'PageTabs' };

export const PageHeader: Story = {
  name: 'Вкладки на всю ширину блока',
  args: { presentation: 'line' },
  render: (args) => (
    <div className="registry-page__header overflow-hidden rounded-xl">
      <PageTabExample key={args.selected} {...args} />
    </div>
  ),
};
