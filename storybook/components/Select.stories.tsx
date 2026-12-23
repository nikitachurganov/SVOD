import { OptionsSelect } from '@/shared/ui/OptionsSelect';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useId, useState } from 'react';
import { FieldLabel } from '@/components/ui/field-label';
import * as Select from '@/components/ui/select';
import { logicProblems } from '@/shared/survey-logic/surveyLogicEditor';
import type { FormPageInstance } from '@/shared/types/form-builder.types';
import type { FieldSize } from '@/shared/ui/fieldSize';
import { PageLogicBar } from '@/shared/ui/form-builder/PageLogicBar';
import { StudiesFilters } from '@/shared/ui/survey/StudiesFilters';
import { readResearchFilters } from '@/shared/utils/surveyCatalog';
import { figmaDesignsFor } from '../figma';
import { sizeControl } from '../sizeControl';
import { fieldBackgroundControl } from '../component-docs/fieldBackground';
import { project } from '../fixtures';

type SelectArgs = React.ComponentProps<typeof Select.Select> & {
  size?: FieldSize;
  initialOpen?: boolean;
  filled?: boolean;
  invalid?: boolean;
  background?: React.ComponentProps<typeof Select.SelectTrigger>['background'];
};

function SelectExample({ initialOpen, invalid, size, background, filled, ...args }: SelectArgs) {
  const id = useId();

  return (
    <div className="w-full max-w-[280px] space-y-1">
      <FieldLabel htmlFor={id} size={size} label="Тип проекта">
        <Select.Select key={String(filled)} defaultValue={filled ? 'survey' : undefined} {...args} defaultOpen={initialOpen}>
          <Select.SelectTrigger id={id} size={size} background={background} aria-invalid={invalid} className="w-full">
            <Select.SelectValue placeholder="Выберите тип" />
          </Select.SelectTrigger>
          <Select.SelectContent position="popper" align="start">
            <Select.SelectItem value="research">Исследование</Select.SelectItem>
            <Select.SelectItem value="survey">Опрос</Select.SelectItem>
            <Select.SelectItem value="archive" disabled>Архив</Select.SelectItem>
          </Select.SelectContent>
        </Select.Select>
      </FieldLabel>
    </div>
  );
}

const meta = {
  title: 'Form/Select',
  id: 'form-select',
  component: Select.Select,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Открывает список значений и позволяет выбрать одно. Подпись группы и недоступные пункты задаются внутри списка.' } },
    sourceFiles: ['src/shared/ui/OptionsSelect.tsx',
      'src/components/ui/select.tsx',
      'src/components/ui/field-label.tsx',
      'src/shared/ui/survey/StudiesFilters.tsx',
      'src/shared/ui/survey/ResearchSearchField.tsx',
      'src/shared/ui/form-builder/TransitionSelect.tsx',
      'src/shared/ui/form-builder/PageLogicBar.tsx',
    ],
    design: figmaDesignsFor('form-select--default'),
  },
  args: { size: 'middle', background: 'white', disabled: false, initialOpen: false },
  argTypes: {
    size: sizeControl,
    filled: { name: 'Заполнено', control: 'boolean' },
    invalid: { name: 'Ошибка', control: 'boolean' },
    background: { name: 'Фон поля', ...fieldBackgroundControl },
  },
  render: (args) => <SelectExample key={String(args.initialOpen)} {...args} />,
} satisfies Meta<SelectArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Select' };

export const Open: Story = {
  name: 'Открытый список',
  args: { initialOpen: true, background: 'gray' },
  parameters: { design: figmaDesignsFor('form-select--open') },
};

export const Selected: Story = { name: 'С выбранным значением', args: { defaultValue: 'survey' } };
export const Disabled: Story = { name: 'Недоступно', args: { disabled: true } };

function PageTransitionExample() {
  const [page, setPage] = useState<FormPageInstance>({ id: 'page-1', title: 'Страница 1', fields: [] });
  const pages = [page, { id: 'page-2', title: 'Страница 2', fields: [] }];

  return (
    <div className="w-full max-w-[760px]">
      <PageLogicBar
        pages={pages}
        pageIndex={0}
        problems={logicProblems(pages).filter(({ pageIndex }) => pageIndex === 0)}
        onChange={(changes) => setPage((current) => ({ ...current, ...changes }))}
      />
    </div>
  );
}

export const PageTransition: Story = {
  name: 'Переход между страницами опроса',
  render: () => <PageTransitionExample />,
};

function StudyFiltersExample({ size }: SelectArgs) {
  const [params, setParams] = useState(() => new URLSearchParams());

  return (
    <StudiesFilters
      size={size}
      filters={readResearchFilters(params)}
      projects={[project]}
      onChange={(key, value) => setParams((previous) => {
        const next = new URLSearchParams(previous);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      })}
    />
  );
}

export const Filters: Story = {
  name: 'Селекты в фильтрах тестов',
  parameters: { design: figmaDesignsFor('form-select--filters') },
  render: (args) => <StudyFiltersExample {...args} />,
};

function ProjectFilter() {
  const [project, setProject] = useState('');
  return <OptionsSelect aria-label="Проект" value={project} onChange={setProject}
    options={[{ value: '', label: 'Все проекты' }, { value: 'study', label: 'Исследование' }]} />;
}

export const Projects: StoryObj = { name: 'Фильтр по проекту', render: () => <ProjectFilter /> };
