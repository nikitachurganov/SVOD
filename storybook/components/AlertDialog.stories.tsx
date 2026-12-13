import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/ui/button';
import * as Alert from '@/components/ui/alert-dialog';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Overlays/AlertDialog',
  id: 'overlays-alertdialog',
  tags: ['autodocs'],
  parameters: {
    design: figmaDesignsFor('overlays-alertdialog--default'),
    docs: { description: { component: 'Запрашивает подтверждение перед выполнением действия.' } },
    sourceFiles: ['src/components/ui/alert-dialog.tsx'],
  },
  args: { initialOpen: false },
  render: ({ initialOpen }) => (
    <Alert.AlertDialog defaultOpen={initialOpen}>
      <Alert.AlertDialogTrigger asChild><Button variant="destructive">Удалить проект</Button></Alert.AlertDialogTrigger>
      <Alert.AlertDialogContent><Alert.AlertDialogHeader><Alert.AlertDialogTitle>Удалить проект?</Alert.AlertDialogTitle>
        <Alert.AlertDialogDescription>Проект исчезнет из списка.</Alert.AlertDialogDescription></Alert.AlertDialogHeader>
        <Alert.AlertDialogFooter><Alert.AlertDialogCancel>Отмена</Alert.AlertDialogCancel><Alert.AlertDialogAction>Удалить</Alert.AlertDialogAction></Alert.AlertDialogFooter>
      </Alert.AlertDialogContent>
    </Alert.AlertDialog>
  ),
} satisfies Meta<{ initialOpen?: boolean }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'AlertDialog' };
