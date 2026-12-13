import { Checkbox, Flex, Select, Typography } from 'antd';
import type { McpConsentPreview } from '@/shared/api/mcp.api';

type Access = { scope: string; allowWrite: boolean };

export function McpAccess({ teams, value, onChange, disabled }: {
  teams: McpConsentPreview['teams'];
  value: Access;
  onChange: (access: Access) => void;
  disabled?: boolean;
}) {
  const all = value.scope === 'all';
  const canWrite = teams.some((team) => (all || team.id === value.scope) && team.can_write);
  return (
    <Flex vertical gap={12}>
      <Flex vertical gap={4}>
        <Typography.Text strong>Доступ к командам</Typography.Text>
        <Select
          aria-label="Доступ к командам"
          value={value.scope}
          options={[
            { value: 'all', label: 'Все команды аккаунта' },
            ...teams.map(({ id, name }) => ({ value: id, label: name })),
          ]}
          onChange={(scope) => onChange({ scope, allowWrite: false })}
          disabled={disabled}
        />
      </Flex>
      <Typography.Text>
        {all ? 'Приложение сможет читать данные всех ваших команд, включая те, к которым вы присоединитесь позже. Нужную команду указывайте в чате.'
          : 'Приложение сможет читать данные только выбранной команды.'}
      </Typography.Text>
      <Typography.Text type="secondary">
        Для чтения доступны проекты, опросы, ответы респондентов, отчёты и списки участников.
      </Typography.Text>
      {canWrite && (
        <Checkbox checked={value.allowWrite} disabled={disabled}
          onChange={(event) => onChange({ ...value, allowWrite: event.target.checked })}>
          Разрешить создание проектов, черновиков опросов и сохранение отчётов там, где моя роль позволяет запись
        </Checkbox>
      )}
    </Flex>
  );
}
