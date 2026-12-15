import { useId } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { PhoneInput } from '@/shared/ui/PhoneInput';
import { figmaDesignsFor } from '../figma';
import { sizeControl } from '../sizeControl';
import { fieldBackgroundControl } from '../component-docs/fieldBackground';

type PhoneArgs = React.ComponentProps<typeof PhoneInput> & { filled?: boolean };
function PhoneExample({ filled, ...args }: PhoneArgs) {
  const id = useId();
  return <div className="max-w-sm">
    <label htmlFor={id}>Телефон</label>
    <PhoneInput id={id} value={filled ? '+79000000000' : undefined} {...args} />
  </div>;
}

const meta = {
  title: 'Form/PhoneInput',
  id: 'form-phoneinput',
  component: PhoneInput,
  tags: ['autodocs'],
  parameters: {
    design: figmaDesignsFor('form-phoneinput--default'),
    docs: { description: { component: 'Поле форматирует номер при вводе и поддерживает вставку из буфера обмена.' } },
    sourceFiles: ['src/shared/ui/PhoneInput.tsx'],
  },
  args: { size: 'middle', background: 'white', disabled: false },
  argTypes: {
    size: sizeControl,
    filled: { name: 'Заполнено', control: 'boolean' },
    background: { name: 'Фон поля', ...fieldBackgroundControl },
  },
  render: (args: PhoneArgs) => <PhoneExample {...args} />,
} satisfies Meta<PhoneArgs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: 'PhoneInput' };

export const Disabled: Story = { name: 'Недоступно', args: { disabled: true } };
