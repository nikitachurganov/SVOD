import { useState } from 'react';
import { RatingInput } from '@/shared/ui/form-builder/RatingInput';
import type { RatingFieldValue } from '@/shared/types/field-values.types';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Radio } from '@/components/ui/fields/choices';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Form/RadioButton',
  id: 'form-radiobutton',
  component: Radio.Group,
  tags: ['autodocs'],
  parameters: {
    docs: { description: { component: 'Позволяет выбрать один вариант из группы.' } },
    sourceFiles: ['src/components/ui/fields/choices.tsx', 'src/components/ui/radio-group.tsx'],
    design: figmaDesignsFor('form-radiobutton--default'),
  },
  args: { disabled: false, size: 'middle' },
  argTypes: { size: { name: 'Размер', control: 'radio', options: ['middle', 'large'] } },
  render: (args) => (
    <form><Radio.Group name="mode" defaultValue="anon" {...args} aria-label="Тип ответа" options={[
      { value: 'anon', label: 'Анонимно' }, { value: 'named', label: 'С именем' },
    ]} /></form>
  ),
} satisfies Meta<typeof Radio.Group>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'RadioButton' };

export const Disabled: Story = { name: 'Недоступно', args: { disabled: true } };

export const Large: Story = { name: "Большой", render: () => <Radio size="large" defaultChecked>Анонимно</Radio> };

function RatingExample() {
  const [answer, setAnswer] = useState<RatingFieldValue>();
  return <RatingInput field={{
    id: 'rating', type: 'rating', label: 'Оценка', description: '', required: false,
    config: { ratingVariant: 'nps', allowClear: true },
  }} value={answer} onChange={setAnswer} />;
}

export const Nps: Story = {
  name: 'Шкала NPS со сбросом',
  render: () => <RatingExample />,
};
