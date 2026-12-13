import type { Meta, StoryObj } from '@storybook/react-vite';
import { ClipboardList } from 'lucide-react';
import { MemoryRouter } from 'react-router-dom';
import { SidebarNavItem } from '@/components/layout/SurveysSidebar';
import { figmaDesignsFor } from '../figma';

const meta = {
  id: 'navigation-sidebarnavitem',
  title: 'Navigation/SidebarNavItem',
  tags: ['autodocs'],
  args: { active: false, collapsed: false },
  parameters: {
    docs: { description: { component: 'Пункт боковой панели. Радиус 8 px совпадает с радиусом кнопок.' } },
    sourceFiles: ['src/components/layout/SurveysSidebar.tsx'],
    design: figmaDesignsFor('navigation-sidebarnavitem--default'),
  },
  render: ({ active, collapsed }) => (
    <MemoryRouter>
      <nav className="app-surveys-shell w-60" aria-label="Основные разделы">
        <SidebarNavItem to="/surveys/studies" label="Тесты" active={active} collapsed={collapsed}
          icon={<ClipboardList className="size-4" aria-hidden="true" />} />
      </nav>
    </MemoryRouter>
  ),
} satisfies Meta<{ active: boolean; collapsed: boolean }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Active: Story = { args: { active: true } };
export const Collapsed: Story = { args: { collapsed: true } };
