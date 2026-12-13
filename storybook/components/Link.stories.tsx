import type { Meta, StoryObj } from '@storybook/react-vite';
import { AppButton } from '@/shared/ui/AppButton';
import { figmaDesignsFor } from '../figma';

type LinkArgs = {
  children: string;
  href: string;
  size: 'small' | 'middle' | 'large';
  state: 'default' | 'hover' | 'disabled';
};

const meta = {
  id: 'actions-link',
  title: 'Actions/Link',
  tags: ['autodocs'],
  args: { children: 'Link', href: '#report', size: 'middle', state: 'default' },
  argTypes: {
    children: { name: 'Текст', control: 'text' },
    href: { name: 'Адрес', control: 'text' },
    size: { name: 'Размер', options: ['small', 'middle', 'large'], control: { type: 'select', labels: { small: 'S', middle: 'M', large: 'L' } } },
    state: { name: 'Состояние', options: ['default', 'hover', 'disabled'], control: { type: 'select', labels: { default: 'Default', hover: 'Hover', disabled: 'Disabled' } } },
  },
  render: ({ state, ...props }) => (
    <span className="component-docs__sample" style={{ display: 'contents' }} data-docs-state={state}>
      <AppButton {...props} type="link" disabled={state === 'disabled'} />
    </span>
  ),
  parameters: {
    docs: { description: { component: 'Ссылка ведёт на другую страницу или к разделу документа. При наведении меняется только цвет текста.' } },
    sourceFiles: ['src/shared/ui/AppButton.tsx', 'src/components/ui/button.tsx'],
    design: figmaDesignsFor('actions-link--default'),
  },
} satisfies Meta<LinkArgs>;
export default meta;
export const Default: StoryObj<typeof meta> = { name: 'Ссылка' };
