import { useId } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { FieldLabel } from '@/components/ui/field-label';
import { PhoneInput } from '@/shared/ui/PhoneInput';
import { figmaDesignsFor } from '../figma';
import { sizeControl } from '../sizeControl';
import { fieldBackgroundControl } from '../component-docs/fieldBackground';

type PhoneArgs = React.ComponentProps<typeof PhoneInput> & { filled?: boolean };
function PhoneExample({ filled, ...args }: PhoneArgs) {
  const id = useId();
  return (
    <div className="w-[280px] max-w-full">
      <FieldLabel htmlFor={id} label="Телефон" size={args.size}>
        <PhoneInput id={id} value={filled ? '+79000000000' : undefined} {...args} />
      </FieldLabel>
    </div>
  );
}

const meta = {
  title: 'Form/PhoneInput',
  id: 'form-phoneinput',
  component: PhoneInput,
  tags: ['autodocs'],
  parameters: {
    design: figmaDesignsFor('form-phoneinput--default'),
    docs: { description: { component: 'Поле форматирует номер при вводе и поддерживает вставку из буфера обмена.' } },
    sourceFiles: ['src/shared/ui/PhoneInput.tsx', 'src/components/ui/field-label.tsx'],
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
