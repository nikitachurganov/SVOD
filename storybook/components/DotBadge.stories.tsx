import type { Meta, StoryObj } from '@storybook/react-vite';
import { Newspaper } from 'lucide-react';
import { DotBadge } from '@/components/ui/dot-badge';
import { figmaDesignsFor } from '../figma';

type DotBadgeArgs = { showDot: boolean; iconSize: 16 | 24 };

const meta = {
  title: 'Information/Dot Badge',
  id: 'information-dotbadge',
  tags: ['autodocs'],
  args: { showDot: true, iconSize: 16 },
  argTypes: {
    showDot: { name: 'Показать точку', control: 'boolean' },
    iconSize: { name: 'Размер иконки в примере', options: [16, 24], control: 'inline-radio' },
  },
  parameters: {
    docs: { description: { component: 'Точка закрепляется в правом верхнем углу иконки или другого элемента.' } },
    sourceFiles: ['src/components/ui/dot-badge.tsx'],
    design: figmaDesignsFor('information-dotbadge--default'),
  },
  render: ({ showDot, iconSize }) => (
    <DotBadge showDot={showDot} role="img" aria-label={showDot ? 'Есть непрочитанные обновления' : 'Все обновления прочитаны'}>
      <Newspaper size={iconSize} aria-hidden="true" />
    </DotBadge>
  ),
} satisfies Meta<DotBadgeArgs>;

export default meta;
export const Default: StoryObj<typeof meta> = { name: 'Dot Badge' };
