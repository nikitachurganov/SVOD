import type { Meta, StoryObj } from '@storybook/react-vite';
import * as Pagination from '@/components/ui/pagination';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Navigation/Pagination',
  id: 'navigation-pagination',
  tags: ['autodocs'],
  parameters: {
    design: figmaDesignsFor('navigation-pagination--default'),
    docs: { description: { component: 'Позволяет перейти к соседней или конкретной странице списка.' } },
    sourceFiles: ['src/components/ui/pagination.tsx'],
  },
  render: ({ page = 1 }) => (
    <Pagination.Pagination>
      <Pagination.PaginationContent>
        <Pagination.PaginationItem><Pagination.PaginationPrevious href={page === 1 ? undefined : "#previous"} aria-disabled={page === 1 || undefined} /></Pagination.PaginationItem>
        <Pagination.PaginationItem><Pagination.PaginationLink href="#page-1" isActive={page === 1}>1</Pagination.PaginationLink></Pagination.PaginationItem>
        <Pagination.PaginationItem><Pagination.PaginationLink href="#page-2" isActive={page === 2}>2</Pagination.PaginationLink></Pagination.PaginationItem>
        <Pagination.PaginationItem><Pagination.PaginationEllipsis /></Pagination.PaginationItem>
        <Pagination.PaginationItem><Pagination.PaginationLink href="#page-8" isActive={page === 8}>8</Pagination.PaginationLink></Pagination.PaginationItem>
      <Pagination.PaginationItem><Pagination.PaginationNext href={page === 8 ? undefined : "#next"} aria-disabled={page === 8 || undefined} /></Pagination.PaginationItem>
      </Pagination.PaginationContent>
    </Pagination.Pagination>
  ),
} satisfies Meta<{ page?: number }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Pagination' };
