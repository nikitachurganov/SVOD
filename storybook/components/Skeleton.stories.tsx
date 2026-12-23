import { LoadingBlock } from '@/shared/ui/Loading';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Skeleton } from '@/components/ui/skeleton';
import { AccountSkeleton } from '@/shared/ui/skeletons/AccountSkeleton';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Information/Skeleton',
  id: 'information-skeleton',
  tags: ['autodocs'],
  parameters: {
    design: figmaDesignsFor('information-skeleton--default'),
    docs: { description: { component: 'Показывает место для содержимого, пока загружаются данные.' } },
    sourceFiles: ['src/shared/ui/Loading.tsx', 'src/components/ui/skeleton.tsx'],
  },
  render: () => (
    <Skeleton className="h-4 w-40" />
  ),
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Skeleton' };

export const Account: StoryObj<typeof AccountSkeleton> = {
  name: 'Настройки и профиль',
  parameters: { sourceFiles: ['src/shared/ui/Loading.tsx', 'src/shared/ui/skeletons/AccountSkeleton.tsx'] },
  args: { section: 'plans' },
  argTypes: {
    section: {
      control: 'select',
      options: ['team', 'members', 'plans', 'profile', 'security', 'ai', 'balance', 'usage', 'operations', 'integrations', 'subscription', 'purchases'],
    },
  },
  render: (args) => <AccountSkeleton {...args} />,
};

export const Response: StoryObj = {
  name: 'Загрузка ответа',
  render: () => <div className="w-72"><LoadingBlock avatar rows={2} title={false} /></div>,
};
