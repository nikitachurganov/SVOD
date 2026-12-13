import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { McpAccess } from '@/components/organization/McpAccess';

function AccessExample({ readerOnly = false }: { readerOnly?: boolean }) {
  const [value, setValue] = useState({ scope: 'all', allowWrite: false });
  return (
    <div style={{ maxWidth: 472 }}>
      <McpAccess teams={[
        { id: 'one', name: 'Дизайн', can_write: !readerOnly },
        { id: 'two', name: 'Исследования', can_write: false },
      ]} value={value} onChange={setValue} />
    </div>
  );
}

const meta = {
  id: 'information-mcpaccess',
  title: 'Information/McpAccess',
  component: AccessExample,
  tags: ['autodocs'],
  args: { readerOnly: false },
  parameters: {
    sourceFiles: ['src/components/organization/McpAccess.tsx', 'src/pages/McpConsentPage.tsx'],
    docs: { description: { component: 'Выбор доступа при подтверждении OAuth в СВОДе.' } },
  },
} satisfies Meta<typeof AccessExample>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: 'Аккаунт и команды' };
export const Reader: Story = { name: 'Только чтение', args: { readerOnly: true } };
