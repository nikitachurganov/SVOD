import type { Meta, StoryObj } from '@storybook/react-vite';
import { type ComponentType } from 'react';
import { ArrowLeftRight, Check, ChevronDown, ChevronRight, CircleArrowUp, ClipboardList, Folder, Home, Info, MoreHorizontal, PanelLeft, PanelLeftClose, Plus, Search, Settings, Users, X } from 'lucide-react';
import * as icons from '@/shared/ui/materialIcons';
import * as filledIcons from '@/components/layout/FilledIcons';
import { figmaDesignsFor } from '../figma';

const lucideIcons = { Plus, X, Check, ChevronDown, ChevronRight, Search, MoreHorizontal, Home, Users, Folder,
  Settings, PanelLeft, PanelLeftClose, CircleArrowUp, ArrowLeftRight, Info, ClipboardList };

const iconEntries = [...Object.entries(icons), ...Object.entries(filledIcons)] as [string, ComponentType<{ className?: string }>][];

const meta = {
  title: 'Iconography/Icons',
  id: 'iconography-icons',
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'В СВОДе используются линейные и заполненные иконки. Доступную подпись задаёт элемент, которому принадлежит действие.' } },
    sourceFiles: ['src/shared/ui/materialIcons.tsx', 'src/components/layout/FilledIcons.tsx'],
    design: figmaDesignsFor('iconography-icons--default'),
  },
  render: () => (
    <ul className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] m-0 gap-3 p-0">
      {Object.entries(lucideIcons).map(([name, Icon]) => <li className="grid list-none justify-items-center gap-2 rounded-lg border p-3" key={name}>
        <Icon size={20} /><span className="break-all text-xs">{name}</span>
      </li>)}
    </ul>
  ),
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Icons' };

export const Filled: Story = {
  name: 'Иконки СВОДа',
  render: () => (
  <ul className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] m-0 gap-3 p-0">
    {iconEntries.map(([name, Icon]) => <li className="grid list-none justify-items-center gap-2 rounded-lg border p-3 text-center" key={name}>
      <Icon className="size-5 text-lg" /><span className="break-all text-xs">{name}</span>
    </li>)}
  </ul>
),
};
