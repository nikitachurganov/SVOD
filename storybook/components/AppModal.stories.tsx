import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { AppButton } from '@/shared/ui/AppButton';
import { AppModal } from '@/shared/ui/AppModal';
import { figmaDesignsFor } from '../figma';

type ModalArgs = { initialOpen?: boolean; phoneSheet?: boolean; customFooter?: boolean };

function ModalExample({ initialOpen = false, phoneSheet = true, customFooter = false }: ModalArgs) {
  const [open, setOpen] = useState(initialOpen);
  const close = () => setOpen(false);
  const footer = customFooter ? (
    <div className="flex flex-wrap justify-end gap-2">
      <AppButton onClick={close}>Пропустить</AppButton>
      <AppButton type="primary" onClick={close}>Применить изменения</AppButton>
    </div>
  ) : undefined;
  return <>
    <AppButton type="primary" onClick={() => setOpen(true)}>Настроить сбор ответов</AppButton>
    <AppModal phoneSheet={phoneSheet} open={open} title="Сбор ответов" okText="Сохранить" onCancel={close} onOk={close} footer={footer}>
      Изменения вступят в силу после сохранения.
    </AppModal>
  </>;
}

const meta = {
  title: 'Overlays/AppModal',
  id: 'overlays-appmodal',
  tags: ['autodocs'],
  parameters: {
    design: figmaDesignsFor('overlays-appmodal--default'),
    docs: { description: { component: 'Диалог СВОДа с действиями подтверждения и отмены. На телефоне phoneSheet открывает нижнюю панель.' } },
    sourceFiles: ['src/shared/ui/AppModal.tsx'],
  },
  args: { initialOpen: false, phoneSheet: true, customFooter: false },
  render: (args) => <ModalExample {...args} />,
} satisfies Meta<ModalArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'AppModal' };
