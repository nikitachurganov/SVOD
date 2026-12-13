import { useEffect } from 'react';
import { toast } from 'sonner';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { AppButton } from '@/shared/ui/AppButton';
import { useNotifications } from '@/shared/context/notifications.context';
import { figmaDesignsFor } from '../figma';

type Feedback = 'none' | 'success' | 'error' | 'info' | 'warning';
const messages = { success: 'Изменения сохранены', error: 'Не удалось сохранить', info: 'Настройки обновлены', warning: 'Проверьте настройки' };

function ToastExamples({ feedback }: { feedback?: Feedback }) {
  const { notifySuccess, notifyError } = useNotifications();
  useEffect(() => {
    if (!feedback || feedback === 'none') return;
    const id = toast[feedback](messages[feedback], { duration: Infinity });
    return () => { toast.dismiss(id); };
  }, [feedback]);
  return (
    <div className="flex flex-wrap gap-2">
      <AppButton onClick={() => notifySuccess('Изменения сохранены')}>Показать успех</AppButton>
      <AppButton onClick={() => notifyError('Не удалось сохранить', 'Попробуйте ещё раз.')}>Показать ошибку</AppButton>
    </div>
  );
}

const meta = {
  title: 'Information/Snackbar',
  id: 'information-snackbar',
  tags: ['autodocs'],
  parameters: {
    design: figmaDesignsFor('information-snackbar--default'),
    docs: { description: { component: 'Краткое уведомление сообщает об успехе или ошибке после действия.' } },
    sourceFiles: ['src/components/ui/sonner.tsx'],
  },
  args: { feedback: 'none' },
  render: (args) => <ToastExamples {...args} />,
} satisfies Meta<{ feedback?: Feedback }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Snackbar' };
