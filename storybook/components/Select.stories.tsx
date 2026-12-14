import type { Meta, StoryObj } from '@storybook/react-vite';
import { useId, useState } from 'react';
import { Label } from '@/components/ui/label';
import * as Select from '@/components/ui/select';
import type { FieldSize } from '@/shared/ui/fieldSize';
import { StudiesFilters } from '@/shared/ui/survey/StudiesFilters';
import { readResearchFilters } from '@/shared/utils/surveyCatalog';
import { figmaDesignsFor } from '../figma';
import { sizeControl } from '../sizeControl';
import { fieldBackgroundControl } from '../component-docs/fieldBackground';
import { project } from '../fixtures';

type SelectArgs = React.ComponentProps<typeof Select.Select> & {
  size?: FieldSize;
  initialOpen?: boolean;
  invalid?: boolean;
  background?: React.ComponentProps<typeof Select.SelectTrigger>['background'];
};

function SelectExample({ initialOpen, invalid, size, background, ...args }: SelectArgs) {
  const id = useId();

  return (
    <div className="w-full max-w-[280px] space-y-1">
      <Label htmlFor={id} className="block leading-5 font-medium">Тип проекта</Label>
      <Select.Select {...args} defaultOpen={initialOpen}>
        <Select.SelectTrigger id={id} size={size} background={background} aria-invalid={invalid} className="w-full">
          <Select.SelectValue placeholder="Выберите тип" />
        </Select.SelectTrigger>
        <Select.SelectContent position="popper" align="start">
          <Select.SelectItem value="research">Исследование</Select.SelectItem>
          <Select.SelectItem value="survey">Опрос</Select.SelectItem>
          <Select.SelectItem value="archive" disabled>Архив</Select.SelectItem>
        </Select.SelectContent>
      </Select.Select>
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
    sourceFiles: ['src/components/ui/select.tsx'],
    design: figmaDesignsFor('form-select--default'),
  },
  args: { size: 'middle', background: 'white', disabled: false, initialOpen: false },
  argTypes: {
    size: sizeControl,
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
