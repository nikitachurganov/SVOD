import { buttonTypes } from '@/components/ui/button';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useArgs } from 'storybook/preview-api';
import { ChevronRight, Plus, Search, Star, X } from 'lucide-react';
import { IconButton, type IconButtonProps } from '@/components/ui/icon-button';
import { figmaDesignsFor } from '../figma';

type IconArgs = {
  isToggled: boolean;
  variant: NonNullable<IconButtonProps['variant']>;
  size: NonNullable<IconButtonProps['size']>;
  state: 'default' | 'hover' | 'focus' | 'pressed' | 'disabled' | 'loading';
};

const icons = { xs: Plus, compact: Plus, sm: Plus, md: Search, lg: X };
const labels = { xs: 'Добавить', compact: 'Добавить', sm: 'Добавить', md: 'Поиск', lg: 'Закрыть' };
const variants = buttonTypes;
const sizes = ['xs', 'compact', 'sm', 'md', 'lg'] satisfies IconArgs['size'][];
const sizeLabels = { xs: 'XS', compact: 'Compact', sm: 'S', md: 'M', lg: 'L' };

const meta = {
  title: 'Actions/IconButton',
  id: 'actions-iconbutton',
  tags: ['autodocs'],
  args: { variant: 'primary', size: 'xs', state: 'default', isToggled: false },
  argTypes: {
    isToggled: { name: 'Выбрана', control: 'boolean', description: 'Для Primary и Secondary. В React задайте aria-pressed.' },
    variant: { name: 'Тип', control: 'select', options: variants },
    size: { name: 'Размер', control: 'select', options: ['xs', 'compact', 'sm', 'md', 'lg'] },
    state: { name: 'Состояние', control: 'select', options: ['default', 'hover', 'focus', 'pressed', 'disabled', 'loading'] },
  },
  parameters: {
    docs: { description: { component: 'Кнопка с одной иконкой. Название действия передаётся через aria-label.' } },
    sourceFiles: ['src/components/ui/icon-button.tsx', 'src/components/ui/button.tsx'],
    design: figmaDesignsFor('actions-iconbutton--default'),
  },
  render: ({ variant, size, state, isToggled }) => {
    const carousel = variant === 'floating' && state !== 'disabled';
    const Icon = carousel ? ChevronRight : icons[size];
    const label = carousel ? 'Следующие проекты' : labels[size];
    return (
      <span className="component-docs__sample" style={{ display: 'contents' }} data-docs-state={state}>
        <IconButton variant={variant} size={size} disabled={state === 'disabled'} loading={state === 'loading'} aria-label={label}
          aria-pressed={isToggled && ['primary', 'secondary'].includes(variant) ? true : undefined}>
          <Icon aria-hidden="true" />
        </IconButton>
      </span>
    );
  },
} satisfies Meta<IconArgs>;

export default meta;
export const Default: StoryObj<typeof meta> = { name: 'IconButton' };
export const Disabled: StoryObj<typeof meta> = {
  name: 'Отключённые кнопки',
  parameters: { design: figmaDesignsFor('actions-iconbutton--disabled'), controls: { disable: true } },
  render: () => (
    <div className="overflow-x-auto bg-background text-foreground">
      <table className="mx-auto w-full max-w-xl text-center text-sm">
        <thead>
          <tr>
            <th scope="col" className="text-left">Тип</th>
            {sizes.map(size => <th key={size} scope="col" className="py-2">{sizeLabels[size]}</th>)}
          </tr>
        </thead>
        <tbody>
          {variants.map(variant => (
            <tr key={variant} className="border-t border-border">
              <th scope="row" className="text-left font-medium capitalize">{variant}</th>
              {sizes.map(size => {
                const Icon = icons[size];
                return (
                  <td key={size} className="p-2">
                    <IconButton variant={variant} size={size} disabled aria-label={labels[size]}>
                      <Icon aria-hidden />
                    </IconButton>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ),
};
export const Toggled: StoryObj<typeof meta> = {
  name: 'Переключатель',
  args: { variant: 'secondary', size: 'md', isToggled: true },
  argTypes: { variant: { options: ['primary', 'secondary'] } },
  parameters: { design: figmaDesignsFor('actions-iconbutton--toggled'), controls: { include: ['variant', 'size', 'isToggled'] } },
  render: function Toggle({ variant, size, isToggled }) {
    const [, updateArgs] = useArgs();
    return (
      <IconButton variant={variant} size={size} aria-label="Избранное" aria-pressed={isToggled} onClick={() => updateArgs({ isToggled: !isToggled })}>
        <Star aria-hidden />
      </IconButton>
    );
  },
};
export const Secondary: StoryObj<typeof meta> = { name: 'Вторичная', args: { variant: 'secondary', size: 'sm' } };
export const Floating: StoryObj<typeof meta> = {
  args: { variant: 'floating', size: 'sm' },
  parameters: { design: figmaDesignsFor('actions-iconbutton--floating') },
};
