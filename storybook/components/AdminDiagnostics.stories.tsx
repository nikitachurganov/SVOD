import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { profile } from '../fixtures';
import { AdminDiagnostics } from '../../src/components/admin/AdminDiagnostics';
import { noop } from '../callbacks';

const meta = {
  id: 'admin-diagnostics',
  title: 'Administration/AdminDiagnostics',
  tags: ['autodocs'],
  parameters: {
    sourceFiles: ['src/components/admin/AdminDiagnostics.tsx'],
  },
  render: () => <div style={{ width: 510, maxWidth: '100%' }}>
    <AdminDiagnostics userId={profile.id} onEvent={noop} />
  </div>,
} satisfies Meta;

export default meta;
export const AnalyticsFailure: StoryObj<typeof meta> = {
  name: 'Ошибка аналитики в архивном опросе',
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText('Диагностический режим'));
    const run = await canvas.findByRole('button', { name: 'Запустить проверку' });
    await waitFor(() => expect(run).toBeVisible());
    await userEvent.click(run);
    await expect(await canvas.findByText('Ошибка сервера.')).toBeVisible();
    await expect(canvas.getByText('Выгрузка разрешена. Разовый пакет.')).toBeVisible();
  },
};
