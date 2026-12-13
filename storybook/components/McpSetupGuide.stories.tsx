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
    docs: { description: { component: 'Подключение ИИ. На вкладке JSON можно скопировать весь файл или отдельную запись. Ссылка на каталог в примере условная.' } },
  },
} satisfies Meta<typeof McpSetupGuide>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: 'Подключение ИИ' };
export const Json: Story = { name: 'Конфигурация MCP', args: { initialTab: 'JSON' } };
export const Cursor: Story = { name: 'Настройка Cursor', args: { initialTab: 'Cursor' } };
export const Published: Story = {
  name: 'После публикации',
  args: { url: 'https://surveys.svodservice.ru/api/mcp', pluginUrl: 'https://chatgpt.com/plugins/svod-example' },
  render: (args) => <div onClick={(event) => {
    if (event.target instanceof Element && event.target.closest('a')?.href === args.pluginUrl) event.preventDefault();
  }}><McpSetupGuide {...args} /></div>,
};
export const Mobile: Story = {
  name: 'На телефоне',
  args: { initialTab: 'JSON' },
  render: (args) => <div style={{ maxWidth: 300 }}><McpSetupGuide {...args} /></div>,
};
