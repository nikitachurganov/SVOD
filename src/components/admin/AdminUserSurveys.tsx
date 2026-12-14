import { Drawer } from '@/components/ui/drawer';
import { useEffect, useState } from 'react';
import { Skeleton, Switch, Table, Tag } from 'antd';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table';
import {
  adminErrorText,
  getAdminSurveyResponse,
  listAdminSurveyResponses,
  listAdminUserSurveys,
} from '../../shared/api/admin.api';
import type { SurveyStatus } from '../../shared/api/surveys.api';
import { SURVEY_STATUS_COLOR, SURVEY_STATUS_LABEL } from '../../pages/surveyStatus';
import { SurveyResponseDrawer } from '../../shared/ui/survey/SurveyResponseDrawer';
import {
  QUALITY_STATUS_COLOR,
  QUALITY_STATUS_LABEL,
  formatDateTime,
  formatDuration,
} from '../../shared/ui/survey/surveyFormat';
import type { AdminResponseItem, AdminResponsesPage, AdminSurveyItem } from '../../types/admin';

const muted = { color: 'var(--app-text-secondary)' } as const;

const RESPONSES_PAGE = 25;

/** What the survey says about who answered it: how many browsers, how many responses are known */
const respondentsTitle = (data: AdminResponsesPage | null): string => {
  if (!data || data.total === 0) return 'Кто отвечал';
  if (data.identified === 0) return 'Кто отвечал: у ответов нет кода браузера';
  const unknown = data.total - data.identified;
  return `Разных браузеров: ${data.respondents}, ответов с кодом: ${data.identified}${
    unknown > 0 ? `, без кода: ${unknown}` : ''
  }`;
};

/** The responses of one survey: when they came, how long they took, what was said */
const SurveyResponsesPanel = ({
  survey,
  onClose,
}: {
  survey: AdminSurveyItem | null;
  onClose: () => void;
}) => {
  const [page, setPage] = useState(1);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [loaded, setLoaded] = useState<{ key: string; data: AdminResponsesPage | null; error: string | null } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const surveyId = survey?.id ?? null;
  const key = surveyId ? `${surveyId}|${page}|${flaggedOnly}` : null;

  useEffect(() => {
    if (!surveyId || !key) return;
    let cancelled = false;
    listAdminSurveyResponses(surveyId, {
      limit: RESPONSES_PAGE,
      offset: (page - 1) * RESPONSES_PAGE,
      flagged: flaggedOnly ? true : undefined,
    })
      .then((data) => {
        if (!cancelled) setLoaded({ key, data, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoaded({ key, data: null, error: adminErrorText(err, 'Не удалось загрузить ответы') });
      });
    return () => {
      cancelled = true;
    };
  }, [surveyId, key, page, flaggedOnly]);

  const current = loaded && loaded.key === key ? loaded : null;
  const data = current?.data ?? loaded?.data ?? null;
  const error = current?.error ?? null;
  const loading = current === null;

  const columns: ColumnsType<AdminResponseItem> = [
    { title: '№', dataIndex: 'number', key: 'number', width: 60 },
    {
      title: 'Когда',
      dataIndex: 'submitted_at',
      key: 'at',
      width: 150,
      render: (value: string) => formatDateTime(value),
    },
    {
      title: 'Респондент',
      key: 'respondent',
      width: 150,
      render: (_, row) => {
        if (!row.respondent_code) return <span style={muted}>не определён</span>;
        const notes = [
          row.repeats_in_survey > 1 ? `${row.repeats_in_survey} раза в этом опросе` : '',
          row.other_surveys > 0 ? `ещё ${row.other_surveys} опр.` : '',
        ].filter(Boolean);
        return (
          <div>
            <Tag color={row.repeats_in_survey > 1 ? 'orange' : 'default'} style={{ marginInlineEnd: 0 }}>
              {row.respondent_code}
            </Tag>
            {notes.length > 0 ? <div style={{ fontSize: 12, ...muted }}>{notes.join(', ')}</div> : null}
          </div>
        );
      },
    },
    {
      title: 'Заполнение',
      dataIndex: 'duration_seconds',
      key: 'duration',
      width: 110,
      render: (value: number | null) => formatDuration(value),
    },
    {
      title: 'Качество',
      dataIndex: 'quality_status',
      key: 'quality',
      width: 140,
      render: (status: AdminResponseItem['quality_status']) => (
        <Tag color={QUALITY_STATUS_COLOR[status]}>{QUALITY_STATUS_LABEL[status]}</Tag>
      ),
    },
    {
      title: 'Ответ',
      key: 'preview',
      render: (_, row) =>
        row.preview.length === 0 ? (
          <span style={muted}>—</span>
        ) : (
          <div>
            {row.preview.slice(0, 2).map((item) => (
              <div key={item.label} style={{ fontSize: 12 }}>
                <span style={muted}>{item.label}: </span>
                {item.text}
              </div>
            ))}
          </div>
        ),
    },
  ];

  const handleChange = (pagination: TablePaginationConfig) => setPage(pagination.current ?? 1);

  return (
    <>
      <Drawer
        open={survey !== null}
        onClose={onClose}
        size={820}
        destroyOnHidden
        title={survey ? `Ответы: ${survey.name}` : 'Ответы'}
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          title={respondentsTitle(data)}
          description="Код вроде Р-4F2A91 — это анонимный идентификатор браузера, а не человека: имени, почты и IP мы не храним. Один человек с другого устройства или в режиме инкогнито получит другой код, а общий компьютер даст один код на нескольких людей. Ответы, пришедшие до включения учёта, и ответы тех, кто отключил отслеживание, кода не имеют."
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <Switch checked={flaggedOnly} onChange={(value) => {
            setFlaggedOnly(value);
            setPage(1);
          }} />
          <span>Только с замечаниями{data ? ` (всего ${data.flagged})` : ''}</span>
        </div>
        {error ? (
          <Alert type="error" showIcon title="Не удалось загрузить ответы" description={error} />
        ) : (
          <Table<AdminResponseItem>
            rowKey="id"
            size="small"
            loading={loading}
            columns={columns}
            dataSource={data?.items ?? []}
            pagination={{
              current: page,
              pageSize: RESPONSES_PAGE,
              total: data?.total ?? 0,
              showSizeChanger: false,
              hideOnSinglePage: true,
            }}
            onChange={handleChange}
            onRow={(row) => ({ onClick: () => setOpenId(row.id), style: { cursor: 'pointer' } })}
            locale={{ emptyText: 'Ответов пока нет' }}
          />
        )}
      </Drawer>
      {surveyId ? (
        <SurveyResponseDrawer
          surveyId={surveyId}
          responseId={openId}
          onClose={() => setOpenId(null)}
          onNavigate={setOpenId}
          load={getAdminSurveyResponse}
        />
      ) : null}
    </>
  );
};

/** The surveys a person made, with how many responses each has; a click opens the responses */
export const AdminUserSurveys = ({ userId }: { userId: string }) => {
  const [loaded, setLoaded] = useState<{ userId: string; items: AdminSurveyItem[] | null; error: string | null } | null>(null);
  const [selected, setSelected] = useState<AdminSurveyItem | null>(null);

  useEffect(() => {
    let cancelled = false;
    listAdminUserSurveys(userId)
      .then((items) => {
        if (!cancelled) setLoaded({ userId, items, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoaded({ userId, items: null, error: adminErrorText(err, 'Не удалось загрузить опросы') });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const current = loaded && loaded.userId === userId ? loaded : null;
  const items = current?.items ?? null;
  const error = current?.error ?? null;

  const columns: ColumnsType<AdminSurveyItem> = [
    {
      title: 'Опрос',
      key: 'name',
      render: (_, row) => (
        <div>
          <div>{row.name}</div>
          <div style={{ fontSize: 12, ...muted }}>
            {row.team_name}
            {row.project_name ? ` · ${row.project_name}` : ''}
          </div>
        </div>
      ),
    },
    {
      title: 'Статус',
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (value: SurveyStatus) => (
        <Tag color={SURVEY_STATUS_COLOR[value] ?? 'default'}>{SURVEY_STATUS_LABEL[value] ?? value}</Tag>
      ),
    },
    { title: 'Вопросов', dataIndex: 'questions_count', key: 'questions', width: 90 },
    {
      title: 'Ответов',
      key: 'responses',
      width: 110,
      render: (_, row) => {
        const notes = [
          row.locked_count > 0 ? `${row.locked_count} сверх квоты` : '',
          row.demo_count > 0 ? `${row.demo_count} тестовых` : '',
        ].filter(Boolean);
        return (
          <div>
            {row.responses_count}
            {notes.length > 0 ? <div style={{ fontSize: 12, ...muted }}>{notes.join(', ')}</div> : null}
          </div>
        );
      },
    },
    {
      title: 'Браузеров',
      key: 'respondents',
      width: 110,
      render: (_, row) =>
        row.identified_count === 0 ? (
          <span style={muted}>—</span>
        ) : (
          <div>
            {row.respondents_count}
            {row.respondents_count < row.identified_count ? (
              <div style={{ fontSize: 12, ...muted }}>есть повторы</div>
            ) : null}
          </div>
        ),
    },
    {
      title: 'Последний ответ',
      dataIndex: 'last_response_at',
      key: 'last',
      width: 150,
      render: (value: string | null) => (value ? formatDateTime(value) : <span style={muted}>нет</span>),
    },
  ];

  if (error) {
    return <Alert type="error" showIcon title="Не удалось загрузить опросы" description={error} />;
  }
  if (!items) return <Skeleton active paragraph={{ rows: 6 }} />;

  return (
    <>
      <Table<AdminSurveyItem>
        rowKey="id"
        size="small"
        columns={columns}
        dataSource={items}
        pagination={false}
        onRow={(row) => ({ onClick: () => setSelected(row), style: { cursor: 'pointer' } })}
        locale={{ emptyText: 'Человек пока не делал опросов' }}
      />
      <SurveyResponsesPanel key={selected?.id ?? 'none'} survey={selected} onClose={() => setSelected(null)} />
    </>
  );
};
