import type { Meta, StoryObj } from '@storybook/react-vite';
import { ChevronRight, Plus, Search, X } from 'lucide-react';
import { IconButton, type IconButtonProps } from '@/components/ui/icon-button';
import { figmaDesignsFor } from '../figma';

type IconArgs = {
  variant: NonNullable<IconButtonProps['variant']>;
  size: NonNullable<IconButtonProps['size']>;
  state: 'default' | 'hover' | 'focus' | 'pressed' | 'disabled' | 'loading';
};

const icons = { xs: Plus, sm: Plus, md: Search, lg: X };
const labels = { xs: 'Добавить', sm: 'Добавить', md: 'Поиск', lg: 'Закрыть' };

const meta = {
  title: 'Actions/IconButton',
  id: 'actions-iconbutton',
  tags: ['autodocs'],
  args: { variant: 'primary', size: 'xs', state: 'default' },
  argTypes: {
    variant: { name: 'Тип', control: 'select', options: ['primary', 'contrast', 'outline', 'filled', 'floating', 'dashed', 'text', 'destructive', 'ghost'] },
    size: { name: 'Размер', control: 'select', options: ['xs', 'sm', 'md', 'lg'] },
    state: { name: 'Состояние', control: 'select', options: ['default', 'hover', 'focus', 'pressed', 'disabled', 'loading'] },
  },
  parameters: {
    docs: { description: { component: 'Кнопка с одной иконкой. Название действия передаётся через aria-label.' } },
    sourceFiles: ['src/components/ui/icon-button.tsx', 'src/components/ui/button.tsx'],
    design: figmaDesignsFor('actions-iconbutton--default'),
  },
  render: ({ variant, size, state }) => {
    const Icon = variant === 'floating' ? ChevronRight : icons[size];
    const label = variant === 'floating' ? 'Следующие проекты' : labels[size];
    return (
      <span className="component-docs__sample" style={{ display: 'contents' }} data-docs-state={state}>
        <IconButton variant={variant} size={size} disabled={state === 'disabled'} loading={state === 'loading'} aria-label={label}>
          <Icon aria-hidden="true" />
        </IconButton>
      </span>
    );
  },
} satisfies Meta<IconArgs>;

export default meta;
export const Default: StoryObj<typeof meta> = { name: 'IconButton' };
export const Floating: StoryObj<typeof meta> = {
  args: { variant: 'floating', size: 'sm' },
  parameters: { design: figmaDesignsFor('actions-iconbutton--floating') },
};
