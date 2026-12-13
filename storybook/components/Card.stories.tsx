import type { Meta, StoryObj } from '@storybook/react-vite';
import * as Card from '@/components/ui/card';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Layout/Card',
  id: 'layout-card',
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Объединяет заголовок, описание и содержимое в карточку.' } },
    sourceFiles: ['src/components/ui/card.tsx'],
    design: figmaDesignsFor('layout-card--default'),
  },
  render: () => (
    <Card.Card className="max-w-sm">
      <Card.CardHeader>
        <Card.CardTitle>Опыт доставки</Card.CardTitle>
        <Card.CardDescription>Тест клиентского опыта</Card.CardDescription>
      </Card.CardHeader>
      <Card.CardContent>24 ответа</Card.CardContent>
    </Card.Card>
  ),
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Card' };
