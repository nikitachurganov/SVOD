import type { Meta, StoryObj } from '@storybook/react-vite';
import { Eye, Pencil } from 'lucide-react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { Menu, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { ResearchRow, ResearchRowActions } from '@/shared/ui/survey/ResearchRow';
import { figmaDesignsFor } from '../figma';

type RowArgs = {
  name: string;
  status: React.ComponentProps<typeof ResearchRow>['status'];
  state: 'default' | 'hover' | 'pressed' | 'focus' | 'action-focus';
  initials: string;
  responseCount: number;
};

const researchPath = '/surveys/study-one';
function ResearchActions({ name }: { name: string }) {
  const navigate = useNavigate();
  return (
    <Menu trigger={<ResearchRowActions aria-label={`Действия с тестом «${name}»`} />}>
      <DropdownMenuItem icon={Eye} onSelect={() => navigate(researchPath)}>Открыть</DropdownMenuItem>
      <DropdownMenuItem icon={Pencil} onSelect={() => navigate(researchPath + '/edit')}>Редактировать</DropdownMenuItem>
    </Menu>
  );
}

const meta = {
  title: 'Layout/ResearchRow',
  id: 'layout-researchrow',
  tags: ['autodocs'],
  args: { name: 'Быстрый сбор обратной связи по NPS', status: 'open', state: 'default', initials: 'Ч', responseCount: 1 },
  argTypes: {
    name: { name: 'Название', control: 'text' },
    initials: { name: 'Инициал автора', control: 'text' },
    responseCount: { name: 'Ответы', control: 'number' },
    status: { name: 'Статус', control: 'select', options: ['open', 'draft', 'closed', 'archived'] },
    state: { name: 'Состояние', control: 'select', options: ['default', 'hover', 'pressed', 'focus', 'action-focus'] },
  },
  parameters: {
    docs: { description: { component: 'Плашка теста с названием, числом ответов, аватаром автора, статусом и меню действий.' } },
    sourceFiles: ['src/shared/ui/survey/ResearchRow.tsx', 'src/shared/ui/survey/ResearchList.tsx'],
    design: figmaDesignsFor('layout-researchrow--default'),
  },
  render: ({ state, name, initials, status, responseCount }) => (
    <MemoryRouter>
      <ul className="component-docs__row m-0 w-full min-w-0 list-none p-0" data-row-state={state}>
        <ResearchRow
          name={name}
          to={researchPath}
          status={status}
          responseCount={responseCount}
          author={{ name: initials, color: 'pink', label: `Автор: ${initials}` }}
          actions={<ResearchActions name={name} />}
        />
      </ul>
    </MemoryRouter>
  ),
} satisfies Meta<RowArgs>;

export default meta;
export const Default: StoryObj<typeof meta> = { name: 'ResearchRow' };

export const Studies: StoryObj<typeof meta> = {
  name: 'Тип теста и проект',
  parameters: {
    docs: { description: { story: 'На главной и в разделе «Тесты» используется одна карточка. Слева показана иконка типа теста, под названием теста — проект.' } },
  },
  render: () => (
    <MemoryRouter>
      <ul className="app-research-rows m-0 grid list-none p-0">
        {([
          { kind: 'survey', name: 'Обратная связь' },
          { kind: 'screens', name: 'Первый клик на странице оформления заказа в мобильном приложении' },
        ] as const).map(({ kind, name }) => (
          <ResearchRow key={kind} kind={kind} to={researchPath} status="draft"
            name={name}
            showProject projectName="Клиентский опыт"
            author={{ name: 'Ч', color: 'pink' }} actions={<ResearchActions name={name} />} />
        ))}
      </ul>
    </MemoryRouter>
  ),
};
