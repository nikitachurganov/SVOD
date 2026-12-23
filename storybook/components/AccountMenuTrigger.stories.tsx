import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { CircleArrowUp, LogOut, User } from 'lucide-react';
import { AccountMenuTrigger } from '@/components/layout/AccountMenuTrigger';
import { TeamMenuItems } from '@/components/layout/TeamMenuItems';
import { DropdownMenuItem, DropdownMenuSeparator, Menu } from '@/components/ui/dropdown-menu';
import { figmaDesignsFor } from '../figma';

const teams = [
  { id: 'main', name: 'Моя команда' },
  { id: 'design', name: 'Дизайн' },
  { id: 'research', name: 'Тесты' },
];

function TeamExample({ compact }: { compact: boolean }) {
  const [activeId, setActiveId] = useState(teams[0].id);
  const active = teams.find((team) => team.id === activeId) ?? teams[0];
  return (
    <div className={compact ? undefined : 'w-60'}>
      <Menu className="w-72" trigger={<AccountMenuTrigger name={active.name} compact={compact} />}>
        <TeamMenuItems organizations={teams} activeId={activeId} selectTeam={setActiveId} onCreateOrg={() => {}} />
      </Menu>
    </div>
  );
}

const meta = {
  title: 'Navigation/AccountMenuTrigger',
  // Keep the IDs already linked to the account and team variants in Figma.
  id: 'components-layout',
  tags: ['autodocs'],
  decorators: [
    (Story) => <div className="w-fit rounded-xl bg-[var(--semantic-layers-page)] p-3"><Story /></div>,
  ],
  parameters: {
    docs: { description: { component: 'Кнопка меню команды или профиля. В компактном виде остаётся только аватар.' } },
    sourceFiles: ['src/components/layout/AccountMenuTrigger.tsx', 'src/components/layout/TeamMenuItems.tsx', 'src/shared/ui/UserAvatar.tsx'],
    design: figmaDesignsFor('components-layout--account-triggers'),
  },
  args: { variant: 'default', compact: false },
  argTypes: { variant: { control: 'radio', options: ['default', 'ghost'] } },
  render: ({ variant, compact }) => {
    if (variant === 'default') return <TeamExample compact={compact} />;
    return (
      <Menu trigger={<AccountMenuTrigger variant={variant} compact={compact} name="Анна Орлова" />}>
        <DropdownMenuItem icon={User}>Профиль</DropdownMenuItem>
        <DropdownMenuItem icon={CircleArrowUp}>Тарифы</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem icon={LogOut} variant="destructive">Выйти</DropdownMenuItem>
      </Menu>
    );
  },
} satisfies Meta<{ variant: 'default' | 'ghost'; compact: boolean }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AccountTriggers: Story = { name: 'AccountMenuTrigger' };
export const Sidebar: Story = {
  name: 'Команда',
  parameters: { design: figmaDesignsFor('components-layout--sidebar') },
};
export const CollapsedSidebar: Story = {
  name: 'Команда · компактно',
  args: { compact: true },
  parameters: { design: figmaDesignsFor('components-layout--collapsed-sidebar') },
};
export const Account: Story = {
  name: 'Профиль',
  args: { variant: 'ghost' },
  parameters: { design: figmaDesignsFor('components-layout--account') },
};
export const CollapsedAccount: Story = {
  name: 'Профиль · компактно',
  args: { variant: 'ghost', compact: true },
  parameters: { design: figmaDesignsFor('components-layout--collapsed-account') },
};
