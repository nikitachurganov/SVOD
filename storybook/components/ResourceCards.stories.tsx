import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router-dom';
import { ResourceCards } from '@/shared/ui/survey/ResourceCards';
import { figmaDesignsFor } from '../figma';

const meta = {
  id: 'layout-resourcecards',
  title: 'Layout/ResourceCards',
  tags: ['autodocs'],
  component: ResourceCards,
  parameters: {
    layout: 'fullscreen',
    sourceFiles: ['src/shared/ui/survey/ResourceCards.tsx'],
    design: figmaDesignsFor('layout-resourcecards--default'),
  },
  render: () => (
    <MemoryRouter>
      <div className="sv-ui @container mx-auto max-w-[1040px] bg-background">
        <ResourceCards />
      </div>
    </MemoryRouter>
  ),
} satisfies Meta<typeof ResourceCards>;

export default meta;
export const Default: StoryObj<typeof meta> = { name: 'Возможности платформы' };
