import type { Meta, StoryObj } from '@storybook/react-vite';
import * as Select from '@/components/ui/select';
import { figmaDesignsFor } from '../figma';
import { fieldBackgroundControl } from '../component-docs/fieldBackground';

type SelectArgs = React.ComponentProps<typeof Select.Select> & {
  triggerSize?: 'sm' | 'default';
  initialOpen?: boolean;
  invalid?: boolean;
  background?: React.ComponentProps<typeof Select.SelectTrigger>['background'];
};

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
  args: { background: 'white', disabled: false, initialOpen: false, triggerSize: 'default' },
  argTypes: { background: { name: 'Фон поля', ...fieldBackgroundControl } },
  render: ({ initialOpen, invalid, triggerSize, background, ...args }) => (
    <Select.Select {...args} open={initialOpen || undefined}>
      <Select.SelectTrigger size={triggerSize} background={background} aria-label="Тип проекта" aria-invalid={invalid}><Select.SelectValue placeholder="Выберите тип" /></Select.SelectTrigger>
      <Select.SelectContent position={initialOpen ? 'popper' : undefined}>
        <Select.SelectGroup>
          <Select.SelectLabel>Тип проекта</Select.SelectLabel>
          <Select.SelectItem value="research">Тест</Select.SelectItem>
          <Select.SelectItem value="survey">Опрос</Select.SelectItem>
          <Select.SelectItem value="archive" disabled>Архив</Select.SelectItem>
        </Select.SelectGroup>
      </Select.SelectContent>
    </Select.Select>
  ),
} satisfies Meta<SelectArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'Select' };

export const Selected: Story = { name: 'С выбранным значением', args: { defaultValue: 'survey' } };
export const Disabled: Story = { name: 'Недоступно', args: { disabled: true } };
