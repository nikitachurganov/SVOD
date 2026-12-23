import type { Meta, StoryObj } from '@storybook/react-vite';
import { ResearchStatus } from '@/shared/ui/survey/ResearchStatus';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Information/ResearchStatus',
  id: 'information-researchstatus',
  component: ResearchStatus,
  render: args => <ResearchStatus {...args} />,
  tags: ['autodocs'],
  args: { status: 'open', responseCount: 0 },
  argTypes: {
    status: { name: 'Статус', control: 'select', options: ['open', 'draft', 'closed', 'archived'] },
    responseCount: { name: 'Ответы', control: { type: 'number', min: 0, step: 1 } },
  },
  parameters: {
    docs: { description: { component: 'Текстовый статус теста в списке. Когда есть ответы, показывает их число рядом со статусом.' } },
    sourceFiles: ['src/shared/ui/survey/ResearchStatus.tsx'],
    design: figmaDesignsFor('information-researchstatus--default'),
  },
} satisfies Meta<typeof ResearchStatus>;

export default meta;
export const Default: StoryObj<typeof meta> = { name: 'ResearchStatus' };
