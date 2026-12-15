import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import type { TabsSize } from '@/components/ui/tabs';
import { sizeControl } from '../sizeControl';
import { figmaDesignsFor } from '../figma';

type Args = { size?: TabsSize; selected?: 'form' | 'responses' | 'all' | 'active' | 'month' | 'year'; disabled?: boolean };

function TabsExample({ size, selected = 'form', disabled }: Args) {
  const period = selected === 'month' || selected === 'year';
  const filter = selected === 'all' || selected === 'active';
  return (
    <Tabs
      key={selected}
      size={size}
      defaultValue={selected}
      disabled={disabled}
      variant={period || filter ? 'compact' : 'plate'}
      aria-label={period ? 'Период оплаты' : filter ? 'Статус теста' : 'Раздел теста'}
      options={period
        ? [{ value: 'month', label: 'Месяц' }, { value: 'year', label: 'Год' }]
        : filter
          ? [{ value: 'all', label: 'Все' }, { value: 'active', label: 'Активные' }]
          : [{ value: 'form', label: 'Анкета' }, { value: 'responses', label: 'Ответы' }]}
    >
      {!period && !filter && (
        <>
          <TabsContent value="form">Вопросы анкеты</TabsContent>
          <TabsContent value="responses">Полученные ответы</TabsContent>
        </>
      )}
    </Tabs>
  );
}

const meta = {
  title: 'Navigation/Tabs',
  id: 'navigation-tabs',
  tags: ['autodocs'],
  args: { size: 'middle' },
  argTypes: {
    size: sizeControl,
    selected: { name: 'Выбор', options: ['form', 'responses', 'all', 'active', 'month', 'year'], control: 'select' },
  },
  parameters: {
    docs: { description: { component: 'Переключает раздел, фильтр или период. Фон плавно перемещается к выбранной вкладке.' } },
    sourceFiles: ['src/components/ui/tabs.tsx'],
    design: figmaDesignsFor('navigation-tabs--default'),
  },
  render: (args: Args) => <TabsExample {...args} />,
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Tabs' };
export const Compact: Story = {
  name: 'Фильтр',
  args: { size: 'small', selected: 'all' },
  parameters: { design: figmaDesignsFor('navigation-tabs--compact') },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const heights = { small: 36, middle: 44, large: 64 };
    await expect(canvas.getByRole('tablist').offsetHeight).toBe(heights[args.size ?? 'small']);
    const all = canvas.getByRole('tab', { name: 'Все' });
    const active = canvas.getByRole('tab', { name: 'Активные' });
    const plate = canvasElement.querySelector('[data-slot="tabs-plate"]');
    await userEvent.click(active);
    await expect(active).toHaveAttribute('aria-selected', 'true');
    await expect(canvasElement.querySelector('[data-slot="tabs-plate"]')).toBe(plate);
    await userEvent.keyboard('{ArrowLeft}');
    await expect(all).toHaveAttribute('aria-selected', 'true');
  },
};
export const Month: Story = {
  name: 'Оплата за месяц',
  args: { size: 'small', selected: 'month' },
  parameters: { design: figmaDesignsFor('navigation-tabs--month') },
};
export const Year: Story = {
  name: 'Оплата за год',
  args: { size: 'small', selected: 'year' },
  parameters: { design: figmaDesignsFor('navigation-tabs--year') },
};
export const Disabled: Story = { name: 'Недоступные вкладки', args: { size: 'small', selected: 'all', disabled: true } };
