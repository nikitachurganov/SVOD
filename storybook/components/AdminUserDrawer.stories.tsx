import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { field, profile, survey } from '../fixtures';
import { done, noop } from '../callbacks';
import { AuthContext } from '../../src/shared/context/auth.context';
import { AdminUserDrawer } from '../../src/components/admin/AdminUserDrawer';
import { AdminUserSurveys } from '../../src/components/admin/AdminUserSurveys';
import '../../src/pages/AdminPage.css';

const meta = {
  id: 'admin-user',
  title: 'Administration/AdminUserDrawer',
  tags: ['autodocs'],
  parameters: {
    sourceFiles: ['src/components/admin/AdminUserDrawer.tsx', 'src/components/admin/AdminUserSurveys.tsx'],
  },
  decorators: [(Story) => (
    <AuthContext.Provider value={{
      profile, user: { id: profile.id, email: profile.email }, isAuthLoading: false,
      signIn: done, signOut: done, refreshProfile: done, signUp: async () => ({ requiresEmailConfirmation: false }),
    }}>
      <Story />
    </AuthContext.Provider>
  )],
  render: () => <AdminUserDrawer userId={profile.id} onClose={noop} onChanged={noop} />,
} satisfies Meta;

export default meta;
export const Overview: StoryObj = {
  name: 'Обзор пользователя',
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const tabs = await body.findByRole('tablist');
    await expect(tabs).toHaveAttribute('data-variant', 'line');
    await expect(within(tabs).getByRole('tab', { name: 'Обзор' })).toHaveAttribute('aria-selected', 'true');
    const panel = body.getByRole('tabpanel', { name: 'Обзор' });
    await expect(panel).toHaveStyle({ overflow: 'auto' });
    await expect(tabs.getBoundingClientRect().bottom).toBeCloseTo(panel.getBoundingClientRect().top, 0);
    await expect(body.queryByRole('button', { name: 'Диагностический доступ' })).not.toBeInTheDocument();
  },
};
export const Customer: StoryObj = {
  name: 'Диагностический доступ в футере',
  render: () => (
    <AdminUserDrawer
      userId="customer"
      support={{ user_id: profile.id, view: true, payments: false, refunds: false, telegram: false, new: 0, admins: [] }}
      onClose={noop}
      onChanged={noop}
    />
  ),
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const launch = await body.findByRole('button', { name: 'Диагностический доступ' });
    await expect(launch.closest('.sv-drawer-footer')).toBeInTheDocument();
    await userEvent.click(body.getByText('Тарифы команд'));
    await expect(body.getByText('Тарифы команд').closest('details')).not.toHaveAttribute('open');
    await expect(launch).toBeVisible();
  },
};
export const Questions: StoryObj = {
  name: 'Вопросы опроса',
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(await body.findByRole('tab', { name: 'Опросы' }));
    await userEvent.click(await body.findByText(survey.name));
    await expect(body.getByText(field.label)).toBeVisible();
    await expect(body.getByRole('button', { name: 'Ответы' })).toBeEnabled();
  },
};
export const Responses: StoryObj = {
  name: 'Просмотр ответа',
  play: async (context) => {
    await Questions.play!(context);
    const body = within(context.canvasElement.ownerDocument.body);
    await userEvent.click(body.getByRole('button', { name: 'Ответы' }));
    await userEvent.click(await body.findByRole('button', { name: /Ответ №1/ }));
    const response = await body.findByRole('dialog', { name: /Ответ №1/ });
    await expect(within(response).getByText('Да')).toBeVisible();
  },
};
export const Empty: StoryObj = {
  name: 'Нет опросов',
  render: () => <AdminUserSurveys userId="empty" />,
};
