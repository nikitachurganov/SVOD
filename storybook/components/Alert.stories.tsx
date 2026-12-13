import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { AppButton } from '@/shared/ui/AppButton';
import { AppAlert } from '@/shared/ui/AppAlert';
import { figmaDesignsFor } from '../figma';

type AlertPresentation = 'error' | 'action' | 'success' | 'warning' | 'info' | 'dismissed';

function InlineAlertExamples({ presentation }: { presentation?: AlertPresentation }) {
  const [failed, setFailed] = useState(true);
  if (presentation && presentation !== 'action') {
    const title = {
      error: 'Не удалось загрузить тесты', success: 'Тесты загружены',
      warning: 'Проверьте настройки доступа', info: 'Создайте первый проект', dismissed: '',
    }[presentation];
    if (presentation === 'dismissed') return failed
      ? <AppButton onClick={() => setFailed(false)}>Показать сообщение</AppButton>
      : <AppAlert type="info" title="Создайте первый проект" showIcon closable onClose={() => setFailed(true)} />;
    return <AppAlert type={presentation} title={title} showIcon closable={presentation === 'warning'} />;
  }
  return (
    <div className="grid max-w-xl gap-3">
      {failed ? (
        <AppAlert
          type="error"
          showIcon
          title="Не удалось загрузить тесты"
          description="Проверьте подключение и повторите попытку."
          action={<AppButton size="small" onClick={() => setFailed(false)}>Повторить</AppButton>}
        />
      ) : <AppAlert type="success" showIcon title="Тесты загружены" />}
      {!presentation && <AppAlert type="warning" showIcon title="Проверьте настройки доступа" closable />}
      {!presentation && <AppAlert type="info" showIcon title="Создайте первый проект" description="В проекте можно собрать тесты одной темы." />}
    </div>
  );
}

const meta = {
  title: 'Information/Alert',
  id: 'information-alert',
  tags: ['autodocs'],
  parameters: {
    design: figmaDesignsFor('information-alert--default'),
    docs: { description: { component: 'Сообщение внутри страницы показывает результат операции и при необходимости предлагает действие.' } },
    sourceFiles: ['src/components/ui/alert.tsx', 'src/shared/ui/AppAlert.tsx'],
  },
  render: (args) => <InlineAlertExamples {...args} />,
} satisfies Meta<{ presentation?: AlertPresentation }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Alert' };
