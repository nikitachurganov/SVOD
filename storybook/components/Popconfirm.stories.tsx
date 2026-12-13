import type { Meta, StoryObj } from '@storybook/react-vite';
import { AppButton } from '@/shared/ui/AppButton';
import { AppModal } from '@/shared/ui/AppModal';
import { AppPopconfirm } from '@/shared/ui/AppConfirm';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Overlays/Popconfirm',
  id: 'overlays-popconfirm',
  tags: ['autodocs'],
  parameters: {
    design: figmaDesignsFor('overlays-popconfirm--default'),
    docs: { description: { component: 'Запрашивает подтверждение рядом с кнопкой действия.' } },
    sourceFiles: ['src/shared/ui/AppConfirm.tsx'],
  },
  args: { initialOpen: false, destructive: false, confirming: false },
  render: ({ initialOpen, destructive, confirming }) => (
    <div className="flex flex-wrap gap-3">
      <AppPopconfirm open={initialOpen || undefined} title={destructive ? "Удалить проект?" : "Архивировать опрос?"} okText={destructive ? "Удалить" : "В архив"} cancelText="Отмена" okButtonProps={{ danger: destructive, ...(confirming && { loading: true }) }} cancelButtonProps={{ disabled: confirming }}>
        <AppButton danger={destructive}>{destructive ? "Удалить" : "Архивировать"}</AppButton>
      </AppPopconfirm>
      {!destructive && !confirming && <AppButton danger onClick={() => AppModal.confirm({ title: 'Удалить проект?', okText: 'Удалить', cancelText: 'Отмена' })}>Удалить</AppButton>}
    </div>
  ),
} satisfies Meta<{ initialOpen?: boolean; destructive?: boolean; confirming?: boolean }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Popconfirm' };
