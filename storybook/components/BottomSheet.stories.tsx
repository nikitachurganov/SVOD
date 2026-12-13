import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import * as Dialog from '@/components/ui/dialog';
import { BottomSheetContent } from '@/components/ui/bottom-sheet';
import { figmaDesignsFor } from '../figma';

function Sheet({ initialOpen = false }: { initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  return <Dialog.Dialog open={open} onOpenChange={setOpen}>
    <Dialog.DialogTrigger asChild><Button variant="outline">Открыть панель</Button></Dialog.DialogTrigger>
    <BottomSheetContent close={() => { setOpen(false); return true; }}>
      <Dialog.DialogTitle>Параметры теста</Dialog.DialogTitle>
      <Dialog.DialogDescription>Выберите нужные параметры.</Dialog.DialogDescription>
    </BottomSheetContent>
  </Dialog.Dialog>;
}

const meta = {
  title: 'Overlays/BottomSheet',
  id: 'overlays-bottomsheet',
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Открывает панель у нижнего края окна. Панель закрывается жестом или по Escape.' } },
    sourceFiles: ['src/components/ui/bottom-sheet.tsx'],
    design: figmaDesignsFor('overlays-bottomsheet--default'),
  },
  args: { initialOpen: false },
  render: (args) => <Sheet {...args} />,
} satisfies Meta<{ initialOpen?: boolean }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'BottomSheet' };
