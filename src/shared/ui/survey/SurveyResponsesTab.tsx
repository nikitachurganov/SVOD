import { isSupportView } from '@/shared/lib/diagnosticAccess';
import { Tabs } from '@/components/ui/tabs';
import { Fragment, useEffect, useState } from 'react';
import { Tag } from '@/components/ui/tag';
import { statusTone } from '@/shared/ui/statusTone';
import { OptionsSelect } from '@/shared/ui/OptionsSelect';
import { LoadingBlock } from '@/shared/ui/Loading';
import { PageControls } from '@/shared/ui/PageControls';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { Empty } from '@/components/ui/display';
import { Table } from '@/components/ui/DataTable';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { Button as UiButton } from '@/components/ui/button';
import { Select as UiSelect, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download } from 'lucide-react';
import type { ColumnsType } from '@/components/ui/DataTable';
import { DownloadOutlined, InfoCircleOutlined, RightOutlined } from '../materialIcons';
import { IS_CLASSIC } from '../../config/design';

import {
  getSurveyResponses,
  type SurveyResponseItem,
  type SurveyResponsesPage,
} from '../../api/surveys.api';
import { ResponseCard } from './ResponseCard';
import { SurveyResponseDrawer } from './SurveyResponseDrawer';
import { SurveyTabSkeleton } from '../skeletons/PageSkeletons';
import {
  QUALITY_STATUS_COLOR,
  QUALITY_STATUS_LABEL,
  dayHeading,
  dayKey,
  formatDateTime,
  formatDuration,
  formatRelative,
} from './surveyFormat';

const PAGE_SIZES = [20, 50, 100];

const shorten = (text: string, max: number): string =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

type FlagFilter = 'all' | 'flagged' | 'clean';
type Order = 'newest' | 'oldest';

interface SurveyResponsesTabProps {
  surveyId: string;
  /** All responses of the survey, whatever the filter (for the counters of the filter) */
  totalCount: number;
  /** Response opened in the side view (kept in the address bar) */
  selectedId: string | null;
  onOpen: (responseId: string) => void;
  onCloseDetail: () => void;
  onDownloadCsv: () => void;
}

const FilterLabel = ({ text, count }: { text: string; count: number }) => (
  <span className="survey-filter__label">
    {text}
    <span className="survey-filter__count">{count}</span>
  </span>
);

/** Responses as a feed of respondents: newest first, grouped by day, each with what they said */
export const SurveyResponsesTab = ({
  surveyId,
  totalCount,
  selectedId,
  onOpen,
  onCloseDetail,
  onDownloadCsv,
}: SurveyResponsesTabProps) => {
  const isMobile = useMediaQuery('(max-width: 767px)');
  const useCards = !IS_CLASSIC || isMobile;

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const [filter, setFilter] = useState<FlagFilter>('all');
  const [order, setOrder] = useState<Order>('newest');
  const requestKey = `${surveyId}|${page}|${pageSize}|${filter}|${order}`;
  const [answer, setAnswer] = useState<{
    key: string;
    data: SurveyResponsesPage | null;
  } | null>(null);
  // Cards of the previous page stay visible while the next one loads
  const [shown, setShown] = useState<SurveyResponsesPage | null>(null);

  useEffect(() => {
    let cancelled = false;
    getSurveyResponses(surveyId, {
      limit: pageSize,
      offset: (page - 1) * pageSize,
      flagged: filter === 'all' ? undefined : filter === 'flagged',
      order,
    })
      .then((data) => {
        if (cancelled) return;
        setAnswer({ key: requestKey, data });
        setShown(data);
      })
      .catch(() => {
        if (!cancelled) setAnswer({ key: requestKey, data: null });
      });
    return () => {
      cancelled = true;
    };
  }, [requestKey, surveyId, page, pageSize, filter, order]);

  const current = answer?.key === requestKey ? answer : null;
  const loading = current === null;
  const failed = current !== null && current.data === null;
  if (!IS_CLASSIC && loading && !shown && !selectedId) return <SurveyTabSkeleton view="responses" />;
  const flaggedCount = shown?.flagged ?? 0;

  // Consecutive responses of one day go under one heading
  const days: Array<{ key: string; heading: string; items: SurveyResponsesPage['items'] }> = [];
  for (const item of shown?.items ?? []) {
    const key = dayKey(item.submitted_at);
    const last = days[days.length - 1];
    if (last && last.key === key) last.items.push(item);
    else days.push({ key, heading: dayHeading(item.submitted_at), items: [item] });
  }

  const columns: ColumnsType<SurveyResponseItem> = [
    {
      title: 'Ответ',
      key: 'number',
      width: 190,
      render: (_: unknown, record) => (
        <div className="survey-resp-who">
          <span
            className={`survey-response__avatar survey-status survey-status--${record.quality_status}`}
            aria-hidden="true"
          >
            {record.number}
          </span>
          <div>
            <strong>№{record.number}</strong>
            <div className="survey-resp-who__meta" title={formatDateTime(record.submitted_at)}>
              {formatRelative(record.submitted_at)}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: 'Что ответил',
      key: 'preview',
      render: (_: unknown, record) => {
        const quote = record.preview.find((item) => item.kind === 'text');
        const values = record.preview.filter((item) => item.kind === 'value');
        if (!quote && values.length === 0) {
          return <span className="survey-resp-empty">Нет заполненных вопросов</span>;
        }
        return (
          <div className="survey-resp-answer">
            {quote && (
              <p className="survey-resp-answer__quote" title={`${quote.label}: ${quote.text}`}>
                «{quote.text}»
              </p>
            )}
            {values.length > 0 && (
              <ul className="survey-response__chips">
                {values.map((item) => (
                  <li key={item.label} title={`${item.label}: ${item.text}`}>
                    <span>{shorten(item.label, 24)}</span>
                    <strong>{shorten(item.text, 36)}</strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      },
    },
    {
      title: 'Получен',
      dataIndex: 'submitted_at',
      key: 'submitted_at',
      width: 160,
      render: (value: string) => formatDateTime(value),
    },
    {
      title: 'Заполнение',
      dataIndex: 'duration_seconds',
      key: 'duration_seconds',
      width: 130,
      render: (value: number | null) => formatDuration(value),
    },
    {
      title: 'Качество',
      dataIndex: 'quality_status',
      key: 'quality_status',
      width: 160,
      render: (status: SurveyResponseItem['quality_status']) => (
        <Tag tone={statusTone(QUALITY_STATUS_COLOR[status])} style={{ margin: 0 }}>
          {QUALITY_STATUS_LABEL[status]}
        </Tag>
      ),
    },
    {
      title: '',
      key: 'open',
      width: 44,
      align: 'right',
      render: () => <RightOutlined className="survey-resp-chevron" aria-hidden="true" />,
    },
  ];

  const emptyText =
    filter === 'all'
      ? 'Пока никто не ответил. Когда респонденты начнут отвечать, здесь появятся их ответы — отправьте им ссылку через кнопку «Поделиться».'
      : 'Под этот фильтр ответов нет.';
  // New design: zero rows because of the filter keep the filter and offer to reset it
  const emptyContent = !IS_CLASSIC && filter !== 'all' ? (
    <div className="survey-feed__empty">
      <p>Под этот фильтр ответов нет.</p>
      <UiButton variant="outline" onClick={() => { setFilter('all'); setPage(1); }}>Сбросить фильтр</UiButton>
    </div>
  ) : emptyText;

  const changePaging = (nextPage: number, nextSize: number) => {
    setPage(nextSize !== pageSize ? 1 : nextPage);
    setPageSize(nextSize);
  };

  return (
    <div className={`survey-feed${!IS_CLASSIC ? ' sv-ui survey-feed--rows' : ''}`}>
      {/* New design: the filter is a list next to the sorting, so it does not read as a second row of tabs */}
      {!IS_CLASSIC ? (
      <div className="survey-feed__toolbar">
        <div className="survey-feed__tools">
          <UiSelect value={filter} onValueChange={(value: FlagFilter) => { setFilter(value); setPage(1); }}>
            <SelectTrigger aria-label="Фильтр по замечаниям качества"><SelectValue /></SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value="all">Все ответы {totalCount}</SelectItem>
              <SelectItem value="flagged">С замечаниями {flaggedCount}</SelectItem>
              <SelectItem value="clean">Без замечаний {Math.max(0, totalCount - flaggedCount)}</SelectItem>
            </SelectContent>
          </UiSelect>
          <UiSelect value={order} onValueChange={(value: Order) => { setOrder(value); setPage(1); }}>
            <SelectTrigger aria-label="Порядок ответов"><SelectValue /></SelectTrigger>
            <SelectContent position="popper"><SelectItem value="newest">Сначала новые</SelectItem><SelectItem value="oldest">Сначала старые</SelectItem></SelectContent>
          </UiSelect>
        </div>
        <UiButton variant="outline" size="sm" onClick={onDownloadCsv} disabled={isSupportView || totalCount === 0}>
          <Download aria-hidden="true" />
          Скачать CSV
        </UiButton>
      </div>
      ) : (
      <div className="survey-feed__toolbar">
        <Tabs<FlagFilter>
          variant="plate"
          className="survey-filter"
          block={isMobile}
          value={filter}
          onValueChange={(value) => {
            setFilter(value);
            setPage(1);
          }}
          options={[
            { label: <FilterLabel text="Все" count={totalCount} />, value: 'all' },
            { label: <FilterLabel text="С замечаниями" count={flaggedCount} />, value: 'flagged' },
            {
              label: <FilterLabel text="Без замечаний" count={Math.max(0, totalCount - flaggedCount)} />,
              value: 'clean',
            },
          ]}
          aria-label="Фильтр по замечаниям качества"
        />
        <div className="survey-feed__tools">
          <OptionsSelect<Order>
            value={order}
            onChange={(value) => {
              setOrder(value);
              setPage(1);
            }}
            style={{ minWidth: 160 }}
            aria-label="Порядок ответов"
            options={[
              { label: 'Сначала новые', value: 'newest' },
              { label: 'Сначала старые', value: 'oldest' },
            ]}
          />
          <Button icon={<DownloadOutlined />} onClick={onDownloadCsv} disabled={isSupportView || totalCount === 0}>
            Скачать CSV
          </Button>
        </div>
      </div>
      )}

      {flaggedCount > 0 && filter === 'all' && (
        <p className="survey-feed__note">
          <InfoCircleOutlined aria-hidden="true" />
          <span>
            Ответов с замечаниями: <strong>{flaggedCount}</strong>. Серьёзные не попадают в аналитику, но
            остаются здесь — откройте ответ, чтобы увидеть причину.
          </span>
        </p>
      )}

      {failed && (
        <Empty
          description="Не удалось загрузить ответы. Обновите страницу и попробуйте ещё раз."
        />
      )}

      {!failed && !useCards && (
        <Table<SurveyResponseItem>
          className="survey-resp-table"
          rowKey="id"
          columns={columns}
          dataSource={shown?.items ?? []}
          loading={loading}
          pagination={false}
          locale={{ emptyText: emptyContent }}
          onRow={(record) => ({
            onClick: () => onOpen(record.id),
            onKeyDown: (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onOpen(record.id);
              }
            },
            tabIndex: 0,
            'aria-label': `Открыть ответ №${record.number}`,
          })}
          rowClassName={(record) =>
            `survey-resp-row survey-resp-row--${record.quality_status}${record.id === selectedId ? ' is-selected' : ''}`
          }
        />
      )}

      {!failed && useCards && shown === null && (
        <div className="survey-feed__grid" aria-busy="true">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="survey-response survey-response--skeleton">
              <LoadingBlock avatar rows={2} title={false} />
            </div>
          ))}
        </div>
      )}

      {useCards && shown && shown.items.length === 0 && !failed && (
        <Empty description={emptyContent} />
      )}

      {useCards && shown && shown.items.length > 0 && (
        <div className={loading ? 'survey-feed__days is-loading' : 'survey-feed__days'}>
          {days.map((day) => (
            <Fragment key={day.key}>
              <h3 className="survey-feed__day">
                {day.heading}
                <span>{day.items.length}</span>
              </h3>
              <div className="survey-feed__grid">
                {day.items.map((item) => (
                  <ResponseCard key={item.id} response={item} selected={item.id === selectedId} onOpen={onOpen} />
                ))}
              </div>
            </Fragment>
          ))}
        </div>
      )}

      <PageControls
        className="survey-feed__pager"
        current={page}
        pageSize={pageSize}
        total={shown?.total ?? 0}
        pageSizeOptions={PAGE_SIZES}
        hideOnSinglePage
        showTotal={(total, [min, max]) => `${min}–${max} из ${total}`}
        onChange={changePaging}
      />

      <SurveyResponseDrawer
        surveyId={surveyId}
        responseId={selectedId}
        onClose={onCloseDetail}
        onNavigate={onOpen}
      />
    </div>
  );
};
