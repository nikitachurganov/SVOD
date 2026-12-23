import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { AiButton } from '@/shared/ui/AiButton';
import { figmaDesignsFor } from '../figma';

const meta = {
  id: 'actions-aibutton',
  title: 'Actions/AiButton',
  component: AiButton,
  render: args => <AiButton {...args} />,
  tags: ['autodocs'],
  args: { children: 'Спросить ИИ', size: 'small', disabled: false, loading: false, 'aria-pressed': false },
  argTypes: {
    children: { name: 'Текст', control: 'text' },
    size: { name: 'Размер', control: 'select', options: ['small', 'middle', 'large'] },
    disabled: { name: 'Недоступна', control: 'boolean' },
    loading: { name: 'Загрузка', control: 'boolean' },
    'aria-pressed': { name: 'Панель открыта', control: 'boolean' },
    onClick: { action: 'Нажатие' },
  },
  parameters: {
    design: figmaDesignsFor('actions-aibutton--default'),
    sourceFiles: ['src/shared/ui/AiButton.tsx', 'src/shared/ui/AiGlow.tsx', 'src/shared/ui/AppButton.tsx', 'src/components/ui/button.tsx'],
    docs: { description: { component: 'Кнопка ИИ с оранжевым бликом вдоль контура. Общий компонент для ИИ-конструктора, помощника и генерации резюме.' } },
  },
} satisfies Meta<typeof AiButton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Active: Story = { name: 'Активна', args: { 'aria-pressed': true, children: 'Скрыть ИИ' } };
export const Loading: Story = { name: 'Загрузка', args: { loading: true, children: 'Формируем резюме' } };
export const Disabled: Story = { name: 'Недоступна', args: { disabled: true } };
export const IconOnly: Story = { name: 'Только иконка', args: { children: null, 'aria-label': 'Спросить ИИ' } };
export const Toggle: Story = {
  name: 'Открытие помощника',
  render: function ToggleButton(args) {
    const [open, setOpen] = useState(false);
    return <AiButton {...args} aria-pressed={open} onClick={() => setOpen(!open)}>{open ? 'Скрыть ИИ' : 'Спросить ИИ'}</AiButton>;
  },
};
