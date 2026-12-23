import { OptionsSelect } from '@/shared/ui/OptionsSelect';
import { Checkbox } from '@/components/ui/fields/choices';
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
    <div className="flex flex-col" style={{ gap: 12 }}>
      <div className="flex flex-col" style={{ gap: 4 }}>
        <strong className="font-semibold">Доступ к командам</strong>
        <OptionsSelect
          aria-label="Доступ к командам"
          value={value.scope}
          options={[
            { value: 'all', label: 'Все команды аккаунта' },
            ...teams.map(({ id, name }) => ({ value: id, label: name })),
          ]}
          onChange={(scope) => onChange({ scope, allowWrite: false })}
          disabled={disabled}
        />
      </div>
      <span>
        {all ? 'Приложение сможет читать данные всех ваших команд, включая те, к которым вы присоединитесь позже. Нужную команду указывайте в чате.'
          : 'Приложение сможет читать данные только выбранной команды.'}
      </span>
      <span className="text-[var(--app-text-secondary)]">
        Для чтения доступны проекты, опросы, ответы респондентов, отчёты и списки участников.
      </span>
      {canWrite && (
        <Checkbox checked={value.allowWrite} disabled={disabled}
          onChange={(event) => onChange({ ...value, allowWrite: event.target.checked })}>
          Разрешить создание проектов, черновиков опросов и сохранение отчётов там, где моя роль позволяет запись
        </Checkbox>
      )}
    </div>
  );
}
