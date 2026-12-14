import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import * as Dialog from '@/components/ui/dialog';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Overlays/Modal',
  id: 'overlays-modal',
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Диалог со слотами для шапки, содержимого и действий. По умолчанию в примере есть кнопки «Отмена» и «Сохранить».' } },
    sourceFiles: ['src/components/ui/dialog.tsx'],
    design: figmaDesignsFor('overlays-modal--default'),
  },
  args: { initialOpen: false, floating: false },
  render: ({ initialOpen, floating }) => (
    <Dialog.Dialog defaultOpen={initialOpen}>
      <Dialog.DialogTrigger asChild><Button>Открыть диалог</Button></Dialog.DialogTrigger>
      <Dialog.DialogContent
        floating={floating}
        header={
          <Dialog.DialogHeader>
            <Dialog.DialogTitle>Новый проект</Dialog.DialogTitle>
            <Dialog.DialogDescription>Укажите название для проекта.</Dialog.DialogDescription>
          </Dialog.DialogHeader>
        }
        footer={
          <Dialog.DialogFooter>
            <Dialog.DialogClose asChild><Button variant="outline">Отмена</Button></Dialog.DialogClose>
            <Dialog.DialogClose asChild><Button>Сохранить</Button></Dialog.DialogClose>
          </Dialog.DialogFooter>
        }
      >
        <Input aria-label="Название проекта" />
      </Dialog.DialogContent>
    </Dialog.Dialog>
  ),
} satisfies Meta<{ initialOpen?: boolean; floating?: boolean }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Modal' };
export const Floating: Story = { name: 'Без затемнения страницы', args: { initialOpen: true, floating: true } };
