import type { Meta, StoryObj } from '@storybook/react-vite';
import { DndContext } from '@dnd-kit/core';
import { ToolPanel } from '@/shared/ui/ToolPanel';
import { figmaDesignsFor } from '../figma';
import { fieldBackgroundControl } from '../component-docs/fieldBackground';

const meta = {
  id: 'form-toolpanel',
  title: 'Form/ToolPanel',
  component: ToolPanel,
  tags: ['autodocs'],
  args: { searchBackground: 'white', isCompact: true, allowTextBlock: true },
  argTypes: { searchBackground: { name: 'Фон поиска', ...fieldBackgroundControl } },
  parameters: {
    design: figmaDesignsFor('form-toolpanel--default'),
    sourceFiles: ['src/shared/ui/ToolPanel.tsx', 'src/shared/ui/form-builder/DraggableFieldItem.tsx'],
    docs: { description: { component: 'Панель полей конструктора с поиском и прокруткой по группам.' } },
  },
  render: (args) => (
    <DndContext>
      <div style={{ display: 'flex', width: args.isCompact ? 'min(320px, 100%)' : 'min(540px, 100%)', height: 340, paddingInlineEnd: 20 }}>
        <ToolPanel {...args} />
      </div>
    </DndContext>
  ),
} satisfies Meta<typeof ToolPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Поля формы' };
