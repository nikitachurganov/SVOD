import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { SupportExample, RefundExample, ReplyExample } from '../supportExamples';
import { AuditLog } from '../../src/components/support/AuditLog';
import { AuditFilters } from '../../src/components/support/AuditFilters';
import { LaunchView } from '../../src/components/support/SupportView';

const meta = {
  id: 'admin-support',
  title: 'Administration/CustomerSupport',
  tags: ['autodocs'],
  parameters: {
    sourceFiles: [
      'src/components/support/SupportDesk.tsx',
      'src/components/support/AuditFilters.tsx',
      'src/components/support/AuditLog.tsx',
      'src/components/support/SupportDetails.tsx',
      'src/components/support/Refund.tsx',
      'src/components/support/SupportView.tsx',
      'src/components/billing/PaymentHistory.tsx',
      'src/components/admin/AdminUserDrawer.tsx',
      'src/pages/AdminPage.tsx',
    ],
  },
} satisfies Meta;
export default meta;

function AuditFiltersExample() {
  const [filters, setFilters] = useState<Record<string, string | undefined>>({});
  return (
    <div className="support-stack">
      <AuditFilters
        filters={filters}
        extended={false}
        onChange={(changes) => setFilters((prev) => ({ ...prev, ...changes }))}
      />
    </div>
  );
}

export const JournalFilters: StoryObj = {
  name: 'Фильтры журнала действий',
  render: () => <AuditFiltersExample />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const channel = canvas.getByRole('combobox', { name: 'Канал' });
    await userEvent.click(channel);
    await userEvent.click(await within(canvasElement.ownerDocument.body).findByText('Telegram'));
    await expect(canvas.getByTitle('Telegram')).toBeVisible();
    const start = canvas.getByLabelText('С даты, мск');
    await userEvent.type(start, '16.12.2026{Enter}');
    await expect(start).toHaveValue('16.12.2026');
  },
};

export const Audit: StoryObj = {
  name: 'Журнал действий',
  render: () => (
    <AuditLog
      rows={[
        {
          id: 'demo',
          created_at: '2026-12-16T12:41:12Z',
          channel: 'web',
          actor_id: 'a1',
          actor_name: 'Никита Соколов',
          customer_id: 'c1',
          customer_name: 'Анна Смирнова',
          event: 'view.start',
          result: 'ok',
          reason: 'Проверка тарифа',
          object_id: 'b5028144-c353-432b-804e-a03270506150',
          request_id: 'b5028144-c353-432b-804e-a03270506200',
        },
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const summary = canvas.getByText('Начало просмотра аккаунта').closest('summary')!;
    summary.focus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByText('Проверка тарифа')).toBeVisible();
  },
};
export const Payments: StoryObj = { name: 'Поступления', render: () => <SupportExample /> };
export const RefundQueue: StoryObj = {
  name: 'Очередь возвратов',
  render: () => <SupportExample state="refunds" />,
};
export const Empty: StoryObj = { name: 'Пустая выборка', render: () => <SupportExample state="empty" /> };
export const Loading: StoryObj = { name: 'Загрузка', render: () => <SupportExample state="loading" /> };
export const Failure: StoryObj = { name: 'Ошибка загрузки', render: () => <SupportExample state="error" /> };
export const Refund: StoryObj = {
  name: 'Заявка на возврат · 360 px',
  render: () => <RefundExample />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const name = canvas.getByLabelText('ФИО');
    name.focus();
    await userEvent.tab();
    await expect(canvas.getByDisplayValue('anna@example.org')).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('combobox')).toHaveFocus();
  },
};
export const Reply: StoryObj = { name: 'Ответ поддержки', render: () => <ReplyExample /> };
export const Session: StoryObj = {
  name: 'Диагностический доступ',
  render: () => <LaunchView id="abc" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Диагностический доступ' })).toBeVisible();
    await expect(canvas.queryByText(/Ответы и аналитика откроются/)).not.toBeInTheDocument();
  },
};
