import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { ResearchSearchField } from '@/shared/ui/survey/ResearchSearchField';
import { figmaDesignsFor } from '../figma';

type Args = {
  size: 'sm' | 'md' | 'lg';
  background: 'white' | 'gray';
  disabled: boolean;
  filled: boolean;
  clearable: boolean;
};

function SearchDemo({ filled, disabled, ...props }: Args) {
  const [value, setValue] = useState(filled ? 'Исследование' : '');
  return (
    <fieldset disabled={disabled} className="w-[280px] min-w-0 max-w-full border-0 p-0">
      <ResearchSearchField {...props} value={value} onChange={setValue} />
    </fieldset>
  );
}

const meta = {
  id: 'form-researchsearchfield',
  title: 'Form/ResearchSearchField',
  tags: ['autodocs'],
  parameters: {
    sourceFiles: ['src/shared/ui/survey/ResearchSearchField.tsx'],
    design: figmaDesignsFor('form-researchsearchfield--default'),
  },
  args: { size: 'sm', background: 'gray', disabled: false, filled: false, clearable: true },
  argTypes: {
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    background: { control: 'radio', options: ['white', 'gray'] },
  },
  render: (args) => <SearchDemo key={String(args.filled)} {...args} />,
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: 'Поиск по названию' };
export const Clear: Story = {
  name: 'Очистка запроса',
  args: { filled: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Очистить поиск' }));
    await expect(canvas.getByRole('textbox')).toHaveValue('');
    await expect(canvas.getByRole('textbox')).toHaveFocus();
  },
};
