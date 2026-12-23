import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { PromptInput } from '@/components/ui/prompt-input';

function Example({ initial = '', disabled = false, loading = false }: { initial?: string; disabled?: boolean; loading?: boolean }) {
  const [value, setValue] = useState(initial);
  return <div className="sv-ui" style={{ maxWidth: 360 }}>
    <PromptInput value={value} onChange={setValue} onSubmit={event => { event.preventDefault(); setValue(''); }}
      label="Что вы хотите узнать?" placeholder="Например, хочу понять, находят ли люди кнопку оформления заказа"
      disabled={disabled} loading={loading} />
  </div>;
}

const meta = {
  title: 'Form/PromptInput',
  id: 'form-promptinput',
  tags: ['autodocs'],
  component: Example,
  parameters: { sourceFiles: ['components/ui/prompt-input'] },
} satisfies Meta<typeof Example>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: 'Пустое поле' };
export const Filled: Story = { name: 'Введённый текст', args: { initial: 'Хочу понять, находят ли пользователи кнопку оформления заказа.' } };
export const Loading: Story = { name: 'Отправка', args: { initial: 'Проверить макет', loading: true } };
export const Disabled: Story = { name: 'Недоступное поле', args: { disabled: true } };
