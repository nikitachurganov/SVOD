import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { DndContext } from '@dnd-kit/core';
import { ToolPanel } from '@/shared/ui/ToolPanel';
import { figmaDesignsFor } from '../figma';
import { fieldBackgroundControl } from '../component-docs/fieldBackground';

const meta = {
  id: 'form-toolpanel',
  title: 'Form/ToolPanel',
  component: ToolPanel,
  tags: ['autodocs'],
  args: { isCompact: true, allowTextBlock: true, searchBackground: 'white' },
  argTypes: { searchBackground: { name: 'Фон поиска', ...fieldBackgroundControl } },
  parameters: {
    design: figmaDesignsFor('form-toolpanel--default'),
    sourceFiles: ['src/shared/ui/ToolPanel.tsx', 'src/shared/ui/form-builder/DraggableFieldItem.tsx', 'src/shared/ui/survey/ResearchSearchField.tsx'],
    docs: { description: { component: 'В конструкторе поиск использует фон поля ввода. В настройках примера можно выбрать серый фон.' } },
  },
  render: (args) => (
    <DndContext>
      <div className="flex h-[420px] max-w-full rounded-xl bg-background p-4" style={{ width: args.isCompact ? 252 : 540 }}>
        <ToolPanel {...args} />
      </div>
    </DndContext>
  ),
} satisfies Meta<typeof ToolPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: 'Поля формы',
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText('Группа полей')).not.toBeInTheDocument();
    await expect(canvas.getByText('Текст без вопроса')).toBeInTheDocument();
    await expect(canvas.queryByText('Разделитель')).not.toBeInTheDocument();
    await expect(canvas.getByText('Страна и город')).toBeInTheDocument();
    await expect(canvas.queryByText('Адрес')).not.toBeInTheDocument();
    const search = canvas.getByRole('textbox', { name: 'Поиск по полям формы' });
    await expect(search).toHaveAttribute('placeholder', 'Поиск по вопросам');
    await userEvent.type(search, 'телефон');
    await expect(canvas.getByText('Номер телефона')).toBeInTheDocument();
    await expect(canvas.queryByText('Короткий текст')).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'Очистить поиск' }));
    await expect(search).toHaveValue('');
  },
};
