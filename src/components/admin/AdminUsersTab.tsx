import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Tag } from '@/components/ui/tag';
import { statusTone } from '@/shared/ui/statusTone';
import { AppCard } from '@/shared/ui/AppCard';
import { Checkbox } from '@/components/ui/fields/choices';
import { Input } from '@/components/ui/fields/text';
import { Select } from '@/components/ui/fields/select';
import { Table } from '@/components/ui/DataTable';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import { AppButton as Button } from '@/shared/ui/AppButton';
import type { ColumnsType, TablePaginationConfig } from '@/components/ui/DataTable';
import type { SorterResult } from '@/components/ui/DataTable';
import { FileExcelOutlined } from '@/shared/ui/materialIcons';
import { X } from 'lucide-react';
import { ReloadOutlined, SearchOutlined } from '../../shared/ui/materialIcons';
import { useDebouncedCallback } from '../../shared/hooks/useDebouncedCallback';
import { useMediaQuery } from '../../shared/hooks/useMediaQuery';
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
import { AdminPhoneFilters } from './AdminPhoneFilters';
import { useColumnPresets } from './useColumnPresets';

/** The server gives 100 rows at most (admin_service.MAX_PAGE_SIZE) */
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];
const DEFAULT_PAGE_SIZE = 25;
const PAGE_SIZE_STORAGE_KEY = 'svod.admin.users.pageSize';
const SEARCH_DELAY_MS = 300;

const readPageSize = (): number => {
  try {
    const stored = Number(localStorage.getItem(PAGE_SIZE_STORAGE_KEY));
    return PAGE_SIZE_OPTIONS.includes(stored) ? stored : DEFAULT_PAGE_SIZE;
  } catch {
    return DEFAULT_PAGE_SIZE;
  }
};

const storePageSize = (size: number): void => {
  try {
    localStorage.setItem(PAGE_SIZE_STORAGE_KEY, String(size));
  } catch {
    // Without storage the choice lives until the tab is closed
  }
};

const TIER_OPTIONS: { value: AdminTier; label: string }[] = [
  { value: 'free', label: 'Бесплатный «Старт»' },
  { value: 'paid', label: 'Платный' },
  { value: 'trial', label: 'Пробный период' },
  { value: 'past_due', label: 'Ожидает оплаты' },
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
  value ? <Tag tone={statusTone("success")}>Да</Tag> : <span style={muted}>Нет</span>;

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
      <div style={{ fontSize: 'var(--text-xs)', ...muted }}>и ещё {row.teams.length - MAX_TEAM_LINES}</div>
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
  const [verified, setVerified] = useState(false);
  const [createdSurvey, setCreatedSurvey] = useState(false);
  const [usedAi, setUsedAi] = useState(false);
  const [exporting, setExporting] = useState(false);
  const isPhone = useMediaQuery('(max-width: 767px)');
  const { notifyError } = useNotifications();
  const columnsState = useColumnPresets(COLUMNS_STORAGE_KEY, ALL_COLUMN_KEYS, ALL_COLUMN_KEYS);
  const [sort, setSort] = useState<AdminSortField>('created_at');
  const [direction, setDirection] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(readPageSize);
  // Answers can come back out of order while the search is typed: only the last request counts
  const lastRequest = useRef(0);
  const [data, setData] = useState<Paged<AdminUserRow> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const query = useMemo<AdminUsersQuery>(
    () => ({
      q: search || undefined,
      tier,
      // A ticked box keeps those who did it; an empty one does not filter
      email_verified: verified || undefined,
      created_survey: createdSurvey || undefined,
      used_ai: usedAi || undefined,
      sort,
      direction,
      page,
      page_size: pageSize,
    }),
    [search, tier, verified, createdSurvey, usedAi, sort, direction, page, pageSize],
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
    const request = ++lastRequest.current;
    setLoading(true);
    setError(null);
    try {
      const result = await listAdminUsers(query);
      if (request === lastRequest.current) setData(result);
    } catch (err) {
      if (request === lastRequest.current) {
        setError(adminErrorText(err, 'Не удалось загрузить пользователей'));
      }
    } finally {
      if (request === lastRequest.current) setLoading(false);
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

  const applySearch = useDebouncedCallback(
    withFirstPage((value: string) => setSearch(value)),
    SEARCH_DELAY_MS,
  );

  // A ticked box keeps those who did it; the computer shows them in the row, a phone in a window
  const flags = [
    { key: 'verified', label: 'Почта подтверждена', checked: verified, onChange: withFirstPage(setVerified) },
    { key: 'created_survey', label: 'Создал опрос', checked: createdSurvey, onChange: withFirstPage(setCreatedSurvey) },
    { key: 'used_ai', label: 'Использовал ИИ', checked: usedAi, onChange: withFirstPage(setUsedAi) },
  ];
  const filtersActive = tier !== undefined || flags.some((flag) => flag.checked);
  const changeTier =withFirstPage((value: AdminTier | undefined) => setTier(value));
  const resetFilters = () => {
    setTier(undefined);
    setVerified(false);
    setCreatedSurvey(false);
    setUsedAi(false);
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
            <div style={{ fontSize: 'var(--text-xs)', ...muted }}>{row.email}</div>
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
          row.email_verified ? <Tag tone={statusTone("success")}>Подтверждена</Tag> : <Tag>Не подтверждена</Tag>,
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
        render: (_, row) => row.teams.length > 1 ? (
          <TeamLines row={row} more cell={(team) => team.is_owner ? (
            <>
              <Tag tone={statusTone(team.plan_code ? 'blue' : 'default')}>{team.plan_title ?? 'Старт'}</Tag>
              {team.plan_ends_at && <span style={muted}> до {formatDate(team.plan_ends_at)}</span>}
            </>
          ) : <span style={muted}>—</span>} />
        ) : (
          <div>
            <Tag tone={statusTone(row.plan_code === 'start' ? 'default' : 'blue')}>
              {PLAN_TITLES[row.plan_code] ?? row.plan_title}
            </Tag>
            {row.plan_code !== 'start' ? (
              <div style={{ fontSize: 'var(--text-xs)', ...muted }}>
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
          <div className="inline-flex items-center flex-wrap" style={{ gap: 4 }}>
            {row.is_active ? <Tag tone={statusTone("success")}>Активен</Tag> : <Tag tone={statusTone("error")}>Заблокирован</Tag>}
            {row.role === 'admin' ? <Tag tone={statusTone("purple")}>Администратор</Tag> : null}
            {!row.ai_enabled ? <Tag tone={statusTone("warning")}>ИИ выключен</Tag> : null}
            {row.deletion_requested_at ? <Tag tone={statusTone("orange")}>Удаление запрошено</Tag> : null}
          </div>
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
    } else if (field) {
      setSort('created_at');
      setDirection('desc');
    }
    const size = pagination.pageSize ?? pageSize;
    if (size !== pageSize) {
      setPageSize(size);
      storePageSize(size);
      setPage(1);
    } else {
      setPage(pagination.current ?? 1);
    }
  };

  return (
    <AppCard className="registry-page__card">
      <div className="admin-filters admin-filters--split">
        {/* The filters wrap among themselves, so the buttons on the right stay level with the fields */}
        <div className="admin-filters__main">
          <Input
            allowClear onClear={() => applySearch('')}
            prefix={<SearchOutlined />}
            placeholder="Имя или почта"
            aria-label="Поиск по имени или почте"
            className="admin-filters__search"
            onChange={(event) => applySearch(event.target.value.trim())}
          />
          {!isPhone && (
            <Select
              allowClear onClear={() => changeTier(undefined)}
              placeholder="Тариф"
              options={TIER_OPTIONS}
              value={tier}
              onChange={changeTier}
              className="admin-filters__select"
            />
          )}
          {isPhone ? (
            <AdminPhoneFilters
              tier={tier}
              tierOptions={TIER_OPTIONS}
              onTierChange={changeTier}
              flags={flags}
              onReset={resetFilters}
            />
          ) : (
            <>
              <Button
                icon={<ReloadOutlined />}
                onClick={() => void load()}
                aria-label="Обновить"
                title="Обновить"
              />
              <div className="admin-filters__checks">
                {flags.map((flag) => (
                  <Checkbox key={flag.key} checked={flag.checked} onChange={(event) => flag.onChange(event.target.checked)}>
                    {flag.label}
                  </Checkbox>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="admin-filters__end">
          {isPhone && (
            <div className="admin-filters__actions">
              <Button icon={<ReloadOutlined />} onClick={() => void load()}>
                Обновить
              </Button>
              {filtersActive && (
                <Button
                  icon={<X className="size-4" />}
                  onClick={resetFilters}
                  aria-label="Сбросить фильтры"
                >
                  Сбросить
                </Button>
              )}
            </div>
          )}
          <AdminColumnsPicker
            columns={TOGGLABLE_COLUMNS}
            visible={columnsState.visible}
            presets={columnsState.presets}
            activePreset={columnsState.activePreset}
            onChange={columnsState.setVisible}
            onSavePreset={columnsState.savePreset}
            onDeletePreset={columnsState.deletePreset}
          />
          <Button
            icon={<FileExcelOutlined />}
            loading={exporting}
            onClick={() => void handleExport()}
            aria-label="Выгрузить в Excel"
            title="Выгрузить в Excel"
          />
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
          className="admin-table"
          columns={shownColumns}
          dataSource={data?.items ?? []}
          loading={loading}
          size="middle"
          scroll={{ x: tableWidth }}
          locale={{ emptyText: 'Никого не найдено' }}
          onChange={handleTableChange}
          pagination={{
            current: page,
            pageSize,
            total: data?.total ?? 0,
            showSizeChanger: true,
            pageSizeOptions: PAGE_SIZE_OPTIONS,
            showTotal: (total) => `Всего: ${total}`,
          }}
          onRow={(row) => ({
            onClick: () => onOpenUser(row.id),
            style: { cursor: 'pointer' },
          })}
        />
      )}
    </AppCard>
  );
};
