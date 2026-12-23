import { buttonTypes } from '@/components/ui/button';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useArgs } from 'storybook/preview-api';
import { Plus } from 'lucide-react';
import { AppButton, type AppButtonProps, type ButtonType } from '@/shared/ui/AppButton';
import { sizeControl } from '../sizeControl';
import { figmaDesignsFor } from '../figma';

type ButtonState = 'default' | 'hover' | 'focus' | 'pressed' | 'disabled' | 'loading';

type ButtonArgs = Omit<AppButtonProps, 'type'> & {
  type: ButtonType;
  state: ButtonState;
  isToggled: boolean;
  iconSlot: 'absent' | 'present';
};

const meta = {
  id: 'actions-button',
  title: 'Actions/Button',
  tags: ['autodocs'],
  args: {
    isToggled: false,
    children: 'Button', type: 'primary', state: 'default', iconSlot: 'absent', iconPlacement: 'start', size: 'small',
  },
  argTypes: {
    isToggled: { name: 'Выбрана', control: 'boolean',
      description: 'Для Primary и Secondary. В React задайте aria-pressed.' },
    children: { name: 'Текст', control: 'text' },
    size: sizeControl,
    type: {
      name: 'Тип',
      options: buttonTypes,
      control: {
        type: 'select',
        labels: { primary: 'Primary', contrast: 'Contrast', outline: 'Outline', secondary: 'Secondary', floating: 'Floating', dashed: 'Dashed', ghost: 'Ghost', destructive: 'Destructive' },
      },
    },
    state: {
      name: 'Состояние',
      options: ['default', 'hover', 'focus', 'pressed', 'disabled', 'loading'],
      control: { type: 'select', labels: { default: 'Default', hover: 'Hover', focus: 'Focus', pressed: 'Pressed', disabled: 'Disabled', loading: 'Loading' } },
    },
    iconSlot: {
      name: 'Слот иконки',
      description: 'Включает содержимое слота icon. Во время загрузки слот показывает индикатор.',
      options: ['absent', 'present'],
      control: { type: 'inline-radio', labels: { absent: 'Нет', present: 'Есть' } },
    },
    iconPlacement: {
      name: 'Положение иконки',
      options: ['start', 'end'],
      control: { type: 'inline-radio', labels: { start: 'В начале', end: 'В конце' } },
      if: { arg: 'iconSlot', eq: 'present' },
    },
    disabled: { table: { disable: true } },
    loading: { table: { disable: true } },
    icon: { table: { disable: true } },
    iconPosition: { table: { disable: true } },
    onClick: { action: 'Нажатие' },
  },
  render: ({ state, iconSlot, isToggled, ...props }) => (
    <span className="component-docs__sample" style={{ display: 'contents' }} data-docs-state={state}>
      <AppButton
        {...props}
        aria-pressed={isToggled && ['primary', 'secondary'].includes(props.type) ? true : undefined}
        disabled={state === 'disabled'}
        loading={state === 'loading'}
        icon={iconSlot === 'present' ? <Plus aria-hidden /> : undefined}
      />
    </span>
  ),
  parameters: {
    docs: { description: { component: 'Кнопка действия СВОДа. Выберите тип, состояние и положение иконки. В React используйте AppButton.' } },
    sourceFiles: ['src/shared/ui/AppButton.tsx', 'src/components/ui/button.tsx'],
    design: figmaDesignsFor('actions-button--default'),
  },
} satisfies Meta<ButtonArgs>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Основная' };
export const Toggled: Story = {
  name: 'Переключатель',
  args: { type: 'secondary', size: 'middle', children: 'Только мои', isToggled: true },
  argTypes: { type: { options: ['primary', 'secondary'] } },
  parameters: { design: figmaDesignsFor('actions-button--toggled'), controls: { include: ['type', 'size', 'children', 'isToggled'] } },
  render: function Toggle({ type, size, children, isToggled }) {
    const [, updateArgs] = useArgs();
    return <AppButton type={type} size={size} aria-pressed={isToggled} onClick={() => updateArgs({ isToggled: !isToggled })}>{children}</AppButton>;
  },
};
export const AddQuestion: Story = {
  name: 'Добавить вопрос',
  args: { children: 'Добавить вопрос', size: 'middle', iconSlot: 'present', block: true },
  parameters: { layout: 'padded' },
};
export const Floating: Story = {
  args: { type: 'floating', children: 'Добавить', iconSlot: 'present' },
  parameters: { design: figmaDesignsFor('actions-button--floating') },
};
export const SignIn: Story = { name: 'Вход', args: { type: 'contrast', children: 'Войти', size: 'middle' } };
export const Outline: Story = {
  name: 'С контуром',
  args: { type: 'outline', size: 'middle', children: 'Посмотреть все', block: true },
  parameters: { layout: 'padded' },
};
export const Secondary: Story = { name: 'Secondary', args: { type: 'secondary', children: 'Подобрать шаблон' } };
export const Ghost: Story = { name: 'Ghost', args: { type: 'ghost', children: 'Отмена' } };
export const OnMutedSurface: Story = {
  name: 'Вторичные кнопки на карточке',
  render: () => (
    <div className="flex flex-wrap gap-2 rounded-2xl bg-card p-4">
      <AppButton type="secondary">Подобрать шаблон</AppButton>
      <AppButton type="secondary" disabled>Скоро появится</AppButton>
      <AppButton type="secondary" loading>Загрузка</AppButton>
      <AppButton type="outline" icon={<Plus />}>Переход на страницу</AppButton>
      <AppButton type="dashed" icon={<Plus />}>Условие</AppButton>
    </div>
  ),
};
export const Destructive: Story = { name: 'Деструктивная', args: { type: 'destructive', children: 'Удалить проект' } };
