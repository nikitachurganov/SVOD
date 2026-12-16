import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { expect, userEvent, within } from 'storybook/test';
import { SurveysSidebar } from '@/components/layout/SurveysSidebar';
import '@/survey-home.css';
import { AuthContext } from '@/shared/context/auth.context';
import { OrganizationContext } from '@/shared/context/organization.context';
import { done, noop } from '../callbacks';
import { figmaDesignsFor } from '../figma';
import { organization, profile } from '../fixtures';

function SidebarDemo({ isCollapsed }: { isCollapsed: boolean }) {
  const [collapsed, setCollapsed] = useState(isCollapsed);
  const navigate = useNavigate();
  return (
    <div className="app-surveys-shell flex h-[660px]">
      <SurveysSidebar isCollapsed={collapsed} onToggleCollapse={() => setCollapsed(v => !v)}
        onNavigate={path => void navigate(path)} onCreateOrg={noop} />
    </div>
  );
}

const meta = {
  id: 'navigation-surveyssidebar',
  title: 'Navigation/SurveysSidebar',
  tags: ['autodocs'],
  parameters: {
    sourceFiles: ['src/components/layout/SurveysSidebar.tsx'],
    design: figmaDesignsFor('navigation-surveyssidebar--default'),
  },
  args: { isCollapsed: false },
  render: ({ isCollapsed }) => (
    <MemoryRouter initialEntries={['/surveys/studies']}>
      <AuthContext.Provider value={{
        profile, user: { id: profile.id, email: profile.email }, isAuthLoading: false,
        signIn: done, signOut: done, refreshProfile: done, signUp: async () => ({ requiresEmailConfirmation: false }),
      }}>
        <OrganizationContext.Provider value={{
          activeOrganization: organization, organizations: [organization], canEdit: true, isLoading: false,
          setActiveOrganizationId: noop, refreshOrganizations: done, createOrganization: async () => organization,
        }}>
          <SidebarDemo key={String(isCollapsed)} isCollapsed={isCollapsed} />
        </OrganizationContext.Provider>
      </AuthContext.Provider>
    </MemoryRouter>
  ),
} satisfies Meta<{ isCollapsed: boolean }>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: 'Боковая навигация' };
export const Collapse: Story = {
  name: 'Сворачивание и раскрытие',
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggle = (name: string) => canvas.getByRole('button', { name });
    const team = () => toggle('Рабочее пространство');
    await expect(getComputedStyle(team()).borderWidth).toBe('0px');
    await expect(getComputedStyle(team().closest('.workspace-switcher')!).borderWidth).toBe('0px');
    await userEvent.click(toggle('Свернуть навигацию'));
    await expect(getComputedStyle(team()).borderWidth).toBe('0px');
    await userEvent.click(toggle('Развернуть навигацию'));
    await expect(toggle('Свернуть навигацию')).toBeVisible();
  },
};
