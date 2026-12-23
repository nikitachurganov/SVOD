import type { Meta, StoryObj } from '@storybook/react-vite';
import { UserAvatar } from '@/shared/ui/UserAvatar';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Images/Avatar',
  id: 'images-avatar',
  component: UserAvatar,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Показывает фотографию участника или первую букву имени.' } },
    sourceFiles: ['src/shared/ui/UserAvatar.tsx'],
    design: figmaDesignsFor('images-avatar--default'),
  },
  args: { name: 'Анна Орлова' },
  render: (args) => (
    <UserAvatar label={args.name.trim() || 'Без имени'} {...args} />
  ),
} satisfies Meta<typeof UserAvatar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Avatar' };
