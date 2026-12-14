import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent, within } from 'storybook/test';
import { McpSetupGuide } from '@/components/organization/McpSetupGuide';

const meta = {
  id: 'information-mcpsetupguide',
  title: 'Information/McpSetupGuide',
  component: McpSetupGuide,
  tags: ['autodocs'],
  args: { url: 'https://surveys.example.invalid/api/mcp' },
  parameters: {
    sourceFiles: ['src/components/organization/McpSetupGuide.tsx', 'src/components/organization/McpConnections.tsx'],
    docs: { description: { component: 'Для Codex и Cursor можно скопировать сообщение с настройками и отправить его в чат. На вкладке JSON доступен весь файл или отдельная запись. Адреса в примерах условные.' } },
  },
} satisfies Meta<typeof McpSetupGuide>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: 'Подключение ИИ' };
export const Codex: Story = {
  name: 'Сообщение для Codex',
  args: { initialTab: 'Codex' },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByText('Текст сообщения'));
  },
};
export const Json: Story = { name: 'Конфигурация MCP', args: { initialTab: 'JSON' } };
export const Cursor: Story = { name: 'Настройка Cursor', args: { initialTab: 'Cursor' } };
export const Published: Story = {
  name: 'После публикации',
  args: { initialTab: 'ChatGPT', url: 'https://surveys.svodservice.ru/api/mcp', pluginUrl: 'https://chatgpt.com/plugins/svod-example' },
  render: (args) => <div onClick={(event) => {
    if (event.target instanceof Element && event.target.closest('a')?.href === args.pluginUrl) event.preventDefault();
  }}><McpSetupGuide {...args} /></div>,
};
export const Mobile: Story = {
  name: 'На телефоне',
  args: { initialTab: 'Codex' },
  render: (args) => <div style={{ maxWidth: 300 }}><McpSetupGuide {...args} /></div>,
};
