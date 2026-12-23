import type { Meta, StoryObj } from '@storybook/react-vite';
import { AnalyticsExclusion } from '@/components/profile/AnalyticsExclusion';
import { figmaDesignsFor } from '../figma';
import '@/pages/ProfilePage.css';

const meta = {
  title: 'Information/AnalyticsExclusion',
  id: 'profile-analytics',
  tags: ['autodocs'],
  component: AnalyticsExclusion,
  parameters: {
    sourceFiles: ['src/components/profile/AnalyticsExclusion.tsx'],
    layout: 'padded',
  },
  decorators: [(Story) => <div className="profile-page"><div className="profile-page__panel"><Story /></div></div>],
  args: { internal: true, initial: true, change: async () => {} },
} satisfies Meta<typeof AnalyticsExclusion>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Excluded: Story = { parameters: { design: figmaDesignsFor('profile-analytics--excluded') },};
export const Paused: Story = { parameters: { design: figmaDesignsFor('profile-analytics--paused') }, args: { initial: false } };
export const Shared: Story = { parameters: { design: figmaDesignsFor('profile-analytics--shared') }, args: { internal: false } };
export const Failure: Story = { parameters: { design: figmaDesignsFor('profile-analytics--failure') }, args: { change: async () => { throw new Error('offline'); } } };
