import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/ui/button';
import { Archive, Eye, FolderInput, Pencil } from 'lucide-react';
import { Menu, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Navigation/Menu',
  id: 'navigation-menu',
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Общее меню профиля, команды и действий с тестами и проектами. Меню открывается кнопкой, поддерживает стрелки и закрывается по Escape.' } },
    sourceFiles: ['src/components/ui/dropdown-menu.tsx'],
    design: figmaDesignsFor('navigation-menu--default'),
  },
  args: { initialOpen: false, disabledItem: false, destructive: false, itemState: 'default' },
  render: ({ initialOpen, disabledItem, destructive, itemState }) => (
    <Menu open={initialOpen || undefined} align="start" trigger={<Button variant="outline">Действия</Button>}>
      <DropdownMenuLabel>Проект</DropdownMenuLabel>
      <DropdownMenuItem icon={Pencil} className={itemState === 'focus' ? 'ring-2 ring-inset ring-ring' : itemState === 'hover' ? 'bg-fill-hover' : undefined}>
        Переименовать
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem icon={Archive} disabled={disabledItem} variant={destructive ? 'destructive' : 'default'}>
        Архивировать
      </DropdownMenuItem>
    </Menu>
  ),
} satisfies Meta<{ initialOpen?: boolean; disabledItem?: boolean; destructive?: boolean; itemState?: 'default' | 'hover' | 'focus' }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Menu' };

export const Research: Story = {
  name: 'Действия с тестом',
  render: ({ initialOpen, disabledItem }) => (
    <Menu open={initialOpen || undefined} align="start" trigger={<Button variant="outline">Тест</Button>}>
      <DropdownMenuItem icon={Eye}>Открыть</DropdownMenuItem>
      <DropdownMenuItem icon={Pencil}>Редактировать</DropdownMenuItem>
      <DropdownMenuItem icon={FolderInput} disabled={disabledItem}>Переместить в проект</DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem icon={Archive} variant="destructive">Архивировать</DropdownMenuItem>
    </Menu>
  ),
};
