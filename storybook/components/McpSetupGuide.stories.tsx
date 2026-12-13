import type { Meta, StoryObj } from '@storybook/react-vite';
import { McpSetupGuide } from '@/components/organization/McpSetupGuide';

const meta = {
  id: 'information-mcpsetupguide',
  title: 'Information/McpSetupGuide',
  component: McpSetupGuide,
  tags: ['autodocs'],
  args: { url: 'https://surveys.example.invalid/api/mcp' },
  parameters: {
    sourceFiles: ['src/components/organization/McpSetupGuide.tsx', 'src/components/organization/McpConnections.tsx'],
    docs: { description: { component: 'Инструкции и промпт для подключения ИИ в профиле. Адрес сервера в примере демонстрационный.' } },
  },
} satisfies Meta<typeof McpSetupGuide>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: 'Подключение ИИ' };
export const Mobile: Story = {
  name: 'На телефоне',
  render: (args) => <div style={{ maxWidth: 300 }}><McpSetupGuide {...args} /></div>,
};
