import { AppCard } from '@/shared/ui/AppCard';
import type { Meta, StoryObj } from '@storybook/react-vite';
import * as Card from '@/components/ui/card';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Layout/Card',
  id: 'layout-card',
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Объединяет заголовок, описание и содержимое в карточку.' } },
    sourceFiles: ['src/shared/ui/AppCard.tsx', 'src/components/ui/card.tsx'],
    design: figmaDesignsFor('layout-card--default'),
  },
  render: () => (
    <Card.Card className="w-[280px] max-w-full">
      <Card.CardHeader>
        <Card.CardTitle>Опыт доставки</Card.CardTitle>
        <Card.CardDescription>Исследование клиентского опыта</Card.CardDescription>
      </Card.CardHeader>
      <Card.CardContent>24 ответа</Card.CardContent>
    </Card.Card>
  ),
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Card' };

export const Report: StoryObj = {
  name: 'Карточка отчёта',
  render: () => <AppCard title="Динамика ответов" size="small">За неделю получено 24 ответа</AppCard>,
};
