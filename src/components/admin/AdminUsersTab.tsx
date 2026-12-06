import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Alert, Card, Checkbox, Input, Select, Space, Table, Tag } from 'antd';
import { AppButton as Button } from '@/shared/ui/AppButton';
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table';
import type { SorterResult } from 'antd/es/table/interface';
import { DownloadOutlined, ReloadOutlined } from '../../shared/ui/materialIcons';
import { adminErrorText, downloadAdminUsersXlsx, listAdminUsers } from '../../shared/api/admin.api';
import { useNotifications } from '../../shared/context/notifications.context';
import type {
  AdminSortField,
  AdminTeamBalance,
  AdminTier,
  AdminUserRow,
  AdminUsersQuery,
  Paged,
} from '../../types/admin';
import { formatTokens } from '../billing/billingFormat';
import {
  OCCUPATION_LABELS,
  PURPOSE_LABELS,
  SOURCE_LABELS,
  answerText,
} from '../onboarding/onboardingOptions';
import { PLAN_TITLES, STATUS_LABELS, formatDate, formatDateTime, personName } from './adminLabels';
import { AdminColumnsPicker } from './AdminColumnsPicker';
import { useColumnPresets } from './useColumnPresets';

const PAGE_SIZE = 25;

const TIER_OPTIONS = [
  { value: 'free', label: 'Бесплатный «Старт»' },
  { value: 'paid', label: 'Платный' },
  { value: 'trial', label: 'Пробный период' },
  { value: 'past_due', label: 'Ожидает оплаты' },
];

const VERIFIED_OPTIONS = [
  { value: 'yes', label: 'Почта подтверждена' },
  { value: 'no', label: 'Почта не подтверждена' },
];

const ACTIVE_OPTIONS = [
  { value: 'yes', label: 'Активные' },
  { value: 'no', label: 'Заблокированные' },
];

const muted = { color: 'var(--app-text-secondary)' } as const;

/** The columns that can be hidden; «Пользователь» is always shown */
const TOGGLABLE_COLUMNS = [
  { key: 'phone', title: 'Телефон' },
  { key: 'verified', title: 'Почта' },
  { key: 'created_at', title: 'Регистрация' },
  { key: 'last_login_at', title: 'Последний вход' },
  { key: 'plan_ends_at', title: 'Тариф' },
  { key: 'teams', title: 'Команда' },
  { key: 'tokens', title: 'Токены (потрачено)' },
  { key: 'tokens_plus', title: 'Токены+ (остаток)' },
  { key: 'surveys', title: 'Опросов' },
  { key: 'responses', title: 'Ответов' },
  { key: 'created_survey', title: 'Создал опрос' },
  { key: 'used_ai', title: 'Использовал ИИ' },
  { key: 'occupation', title: 'Роль (анкета)' },
  { key: 'purpose', title: 'Цель первого опроса' },
  { key: 'source', title: 'Откуда узнал' },
  { key: 'state', title: 'Статус' },
];

const ALL_COLUMN_KEYS = TOGGLABLE_COLUMNS.map((column) => column.key);
const COLUMNS_STORAGE_KEY = 'svod.admin.users.columns.v1';

const Answer = ({ text }: { text: string }) =>
  text ? <span title={text}>{text}</span> : <span style={muted}>—</span>;

const YesMark = ({ value }: { value: boolean }) =>
  value ? <Tag color="success">Да</Tag> : <span style={muted}>Нет</span>;

const TEAM_ROLE_LABELS: Record<string, string> = {
  owner: 'владелец',
  admin: 'админ',
  editor: 'редактор',
  reader: 'читатель',
};

/** The teams shown in a cell; every column uses the same order, so the lines of one team stay level */
const MAX_TEAM_LINES = 4;

const plusText = (team: AdminTeamBalance): ReactNode => {
  const parts: string[] = [];
  if (team.plan_title) {
    parts.push(`${team.plan_title}: ${formatTokens(team.plan_tokens)} / ${formatTokens(team.plan_quota)}`);
  }
  if (team.purchased_tokens > 0) {
    parts.push(`${team.plan_title ? '+ ' : 'пакеты '}${formatTokens(team.purchased_tokens)}`);
  }
  return parts.length > 0 ? parts.join(' ') : <span style={muted}>—</span>;
};

const TeamLines = ({
  row,
  cell,
  more = false,
}: {
  row: AdminUserRow;
  cell: (team: AdminTeamBalance) => ReactNode;
  more?: boolean;
}) => (
  <div>
    {row.teams.slice(0, MAX_TEAM_LINES).map((team) => (
      <div key={team.id} style={{ lineHeight: '22px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {cell(team)}
      </div>
    ))}
    {more && row.teams.length > MAX_TEAM_LINES ? (
      <div style={{ fontSize: 12, ...muted }}>и ещё {row.teams.length - MAX_TEAM_LINES}</div>
    ) : null}
  </div>
);

interface Props {
  onOpenUser: (userId: string) => void;
  /** Changes when something in the drawer was saved, so the table reloads */
  refreshKey: number;
}

export const AdminUsersTab = ({ onOpenUser, refreshKey }: Props) => {
  const [search, setSearch] = useState('');
  const [tier, setTier] = useState<AdminTier | undefined>();
  const [verified, setVerified] = useState<'yes' | 'no' | undefined>();
  const [active, setActive] = useState<'yes' | 'no' | undefined>();
  const [createdSurvey, setCreatedSurvey] = useState(false);
  const [usedAi, setUsedAi] = useState(false);
  const [exporting, setExporting] = useState(false);
  const { notifyError } = useNotifications();
  const columnsState = useColumnPresets(COLUMNS_STORAGE_KEY, ALL_COLUMN_KEYS, ALL_COLUMN_KEYS);
  const [sort, setSort] = useState<AdminSortField>('created_at');
  const [direction, setDirection] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<AdminUserRow> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const query = useMemo<AdminUsersQuery>(
    () => ({
      q: search.trim() || undefined,
      tier,
      email_verified: verified === undefined ? undefined : verified === 'yes',
      is_active: active === undefined ? undefined : active === 'yes',
      // A ticked box keeps those who did it; an empty one does not filter
      created_survey: createdSurvey || undefined,
      used_ai: usedAi || undefined,
      sort,
      direction,
      page,
      page_size: PAGE_SIZE,
    }),
    [search, tier, verified, active, createdSurvey, usedAi, sort, direction, page],
  );

  const handleExport = async () => {
    setExporting(true);
    try {
      const { page: _page, page_size: _size, ...filters } = query;
      await downloadAdminUsersXlsx(filters);
    } catch (err) {
      notifyError('Не удалось выгрузить пользователей', adminErrorText(err, 'Попробуйте ещё раз'));
    } finally {
      setExporting(false);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await listAdminUsers(query));
    } catch (err) {
      setError(adminErrorText(err, 'Не удалось загрузить пользователей'));
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  // A filter changes the result, so the first page is shown again
  const withFirstPage = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(1);
  };

  const columns = useMemo<ColumnsType<AdminUserRow>>(() => {
    const sortOrder = (field: AdminSortField) =>
      sort === field ? (direction === 'asc' ? ('ascend' as const) : ('descend' as const)) : null;
    return [
      {
        title: 'Пользователь',
        key: 'name',
        sorter: true,
        sortOrder: sortOrder('name'),
        width: 240,
        render: (_, row) => (
          <div>
            <div>{personName(row) || '—'}</div>
            <div style={{ fontSize: 12, ...muted }}>{row.email}</div>
          </div>
        ),
      },
      {
        title: 'Телефон',
        dataIndex: 'phone_number',
        key: 'phone',
        width: 140,
        render: (value: string) => value || '—',
      },
      {
        title: 'Почта',
        key: 'verified',
        width: 140,
        render: (_, row) =>
          row.email_verified ? <Tag color="success">Подтверждена</Tag> : <Tag>Не подтверждена</Tag>,
      },
      {
        title: 'Регистрация',
        dataIndex: 'created_at',
        key: 'created_at',
        sorter: true,
        sortOrder: sortOrder('created_at'),
        width: 130,
        render: (value: string) => formatDate(value),
      },
      {
        title: 'Последний вход',
        dataIndex: 'last_login_at',
        key: 'last_login_at',
        sorter: true,
        sortOrder: sortOrder('last_login_at'),
        width: 160,
        render: (value: string | null) =>
          value ? formatDateTime(value) : <span style={muted}>не входил</span>,
      },
      {
        title: 'Тариф',
        key: 'plan_ends_at',
        sorter: true,
        sortOrder: sortOrder('plan_ends_at'),
        width: 200,
        render: (_, row) => (
          <div>
            <Tag color={row.plan_code === 'start' ? 'default' : 'blue'}>
              {PLAN_TITLES[row.plan_code] ?? row.plan_title}
            </Tag>
            {row.plan_code !== 'start' ? (
              <div style={{ fontSize: 12, ...muted }}>
                {STATUS_LABELS[row.subscription_status] ?? row.subscription_status}
                {row.plan_ends_at ? ` до ${formatDate(row.plan_ends_at)}` : ''}
              </div>
            ) : null}
          </div>
        ),
      },
      {
        title: 'Команда',
        key: 'teams',
        width: 220,
        render: (_, row) =>
          row.teams.length === 0 ? (
            <span style={muted}>—</span>
          ) : (
            <TeamLines
              row={row}
              more
              cell={(team) => (
                <>
                  {team.name}
                  {team.is_owner ? null : <span style={muted}> · {TEAM_ROLE_LABELS[team.role] ?? team.role}</span>}
                </>
              )}
            />
          ),
      },
      {
        title: 'Токены (потрачено)',
        key: 'tokens',
        width: 170,
        render: (_, row) =>
          row.teams.length === 0 ? (
            <>
              {formatTokens(row.ai_tokens_used)} / {formatTokens(row.ai_tokens_max)}
            </>
          ) : (
            <TeamLines
              row={row}
              cell={(team) => (
                <>
                  {formatTokens(team.free_quota - team.free_tokens)} / {formatTokens(team.free_quota)}
                </>
              )}
            />
          ),
      },
      {
        title: 'Токены+ (остаток)',
        key: 'tokens_plus',
        width: 220,
        render: (_, row) =>
          row.teams.length === 0 ? (
            <span style={muted}>—</span>
          ) : (
            <TeamLines row={row} cell={(team) => plusText(team)} />
          ),
      },
      { title: 'Опросов', dataIndex: 'surveys_count', key: 'surveys', width: 90 },
      { title: 'Ответов', dataIndex: 'responses_count', key: 'responses', width: 90 },
      {
        title: 'Создал опрос',
        key: 'created_survey',
        width: 120,
        render: (_, row) => <YesMark value={row.created_survey} />,
      },
      {
        title: 'Использовал ИИ',
        key: 'used_ai',
        width: 130,
        render: (_, row) => <YesMark value={row.used_ai} />,
      },
      {
        title: 'Роль (анкета)',
        key: 'occupation',
        width: 230,
        render: (_, row) => (
          <Answer
            text={answerText(OCCUPATION_LABELS, row.onboarding?.occupation, row.onboarding?.occupation_other)}
          />
        ),
      },
      {
        title: 'Цель первого опроса',
        key: 'purpose',
        width: 250,
        render: (_, row) => {
          const answers = row.onboarding;
          const labels = (answers?.purposes ?? []).map((code) => PURPOSE_LABELS[code] ?? code).join('; ');
          return <Answer text={labels && answers?.purpose_other ? `${labels}: ${answers.purpose_other}` : labels} />;
        },
      },
      {
        title: 'Откуда узнал',
        key: 'source',
        width: 210,
        render: (_, row) => (
          <Answer text={answerText(SOURCE_LABELS, row.onboarding?.source, row.onboarding?.source_other)} />
        ),
      },
      {
        title: 'Статус',
        key: 'state',
        width: 220,
        render: (_, row) => (
          <Space size={[4, 4]} wrap>
            {row.role === 'admin' ? <Tag color="purple">Администратор</Tag> : null}
            {row.is_active ? <Tag color="success">Активен</Tag> : <Tag color="error">Заблокирован</Tag>}
            {!row.ai_enabled ? <Tag color="warning">ИИ выключен</Tag> : null}
            {row.deletion_requested_at ? <Tag color="orange">Удаление запрошено</Tag> : null}
          </Space>
        ),
      },
    ];
  }, [sort, direction]);

  const shownColumns = useMemo(
    () => columns.filter((column) => column.key === 'name' || columnsState.visible.includes(String(column.key))),
    [columns, columnsState.visible],
  );
  const tableWidth = shownColumns.reduce((sum, column) => sum + (Number(column.width) || 120), 0);

  const handleTableChange = (
    pagination: TablePaginationConfig,
    _filters: unknown,
    sorter: SorterResult<AdminUserRow> | SorterResult<AdminUserRow>[],
  ) => {
    const one = Array.isArray(sorter) ? sorter[0] : sorter;
    const field = one?.columnKey as AdminSortField | undefined;
    if (field && one?.order) {
      setSort(field);
      setDirection(one.order === 'ascend' ? 'asc' : 'desc');
    } else {
      setSort('created_at');
      setDirection('desc');
    }
    setPage(pagination.current ?? 1);
  };

  return (
    <Card className="registry-page__card">
      <div className="admin-filters">
        <Input.Search
          allowClear
          placeholder="Поиск по имени или почте"
          className="admin-filters__search"
          onSearch={withFirstPage(setSearch)}
        />
        <Select
          allowClear
          placeholder="Тариф"
          options={TIER_OPTIONS}
          value={tier}
          onChange={withFirstPage((value: AdminTier | undefined) => setTier(value))}
          className="admin-filters__select"
        />
        <Select
          allowClear
          placeholder="Почта"
          options={VERIFIED_OPTIONS}
          value={verified}
          onChange={withFirstPage((value: 'yes' | 'no' | undefined) => setVerified(value))}
          className="admin-filters__select"
        />
        <Select
          allowClear
          placeholder="Аккаунт"
          options={ACTIVE_OPTIONS}
          value={active}
          onChange={withFirstPage((value: 'yes' | 'no' | undefined) => setActive(value))}
          className="admin-filters__select"
        />
        <Checkbox
          checked={createdSurvey}
          onChange={(event) => withFirstPage(setCreatedSurvey)(event.target.checked)}
        >
          Создал опрос
        </Checkbox>
        <Checkbox checked={usedAi} onChange={(event) => withFirstPage(setUsedAi)(event.target.checked)}>
          Использовал ИИ
        </Checkbox>
        <Button icon={<ReloadOutlined />} onClick={() => void load()} aria-label="Обновить" />
        <div className="admin-filters__end">
          <AdminColumnsPicker
            columns={TOGGLABLE_COLUMNS}
            visible={columnsState.visible}
            presets={columnsState.presets}
            activePreset={columnsState.activePreset}
            onChange={columnsState.setVisible}
            onSavePreset={columnsState.savePreset}
            onDeletePreset={columnsState.deletePreset}
          />
          <Button icon={<DownloadOutlined />} loading={exporting} onClick={() => void handleExport()}>
            Выгрузить в Excel
          </Button>
        </div>
      </div>

      {error ? (
        <Alert
          type="error"
          showIcon
          title="Ошибка загрузки"
          description={error}
          action={
            <Button size="small" onClick={() => void load()}>
              Повторить
            </Button>
          }
        />
      ) : (
        <Table<AdminUserRow>
          rowKey="id"
          columns={shownColumns}
          dataSource={data?.items ?? []}
          loading={loading}
          size="middle"
          scroll={{ x: tableWidth }}
          locale={{ emptyText: 'Никого не найдено' }}
          onChange={handleTableChange}
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total: data?.total ?? 0,
            showSizeChanger: false,
            showTotal: (total) => `Всего: ${total}`,
          }}
          onRow={(row) => ({
            onClick: () => onOpenUser(row.id),
            style: { cursor: 'pointer' },
          })}
        />
      )}
    </Card>
  );
};
