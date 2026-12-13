import type { Meta, StoryObj } from '@storybook/react-vite';
import { BookOpen } from 'lucide-react';
import { Tag } from '@/components/ui/tag';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { figmaDesignsFor } from '../figma';

type Args = {
  label: string;
  size: 'sm' | 'md' | 'lg';
  tone: 'neutral' | 'brand' | 'success' | 'info' | 'warning' | 'danger';
  interactive: boolean;
};

const meta = {
  title: 'Information/Tag',
  id: 'information-tag',
  tags: ['autodocs'],
  args: { label: 'Открыт', size: 'sm', tone: 'success', interactive: false },
  argTypes: {
    size: { control: 'select', options: ['sm', 'md', 'lg'] },
    tone: { control: 'select', options: ['neutral', 'brand', 'success', 'info', 'warning', 'danger'] },
  },
  parameters: {
    docs: { description: { component: 'Метка для статуса, типа или методики. Интерактивный вариант открывает связанное действие или справку.' } },
    sourceFiles: ['src/components/ui/tag.tsx'],
    design: figmaDesignsFor('information-tag--default'),
  },
  render: ({ label, size, tone, interactive }) => interactive ? (
    <Dialog>
      <DialogTrigger asChild>
        <Tag interactive size={size} tone={tone}><BookOpen aria-hidden="true" />{label}</Tag>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Net Promoter Score</DialogTitle>
        <DialogDescription>Методика измеряет готовность клиентов рекомендовать продукт или услугу.</DialogDescription>
      </DialogContent>
    </Dialog>
  ) : <Tag size={size} tone={tone}>{label}</Tag>,
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Статус' };
export const Brand: Story = {
  name: 'Фирменный',
  args: { label: 'Самый популярный', size: 'md', tone: 'brand' },
};
export const Interactive: Story = {
  name: 'Справка по методике',
  args: { label: 'Методика: Net Promoter Score (NPS)', size: 'lg', tone: 'neutral', interactive: true },
};
