import { useState } from 'react';
import { Table } from '@/components/ui/DataTable';
import { Statistic, Collapse, Progress, Descriptions, Steps, Breadcrumb, Empty, Result } from '@/components/ui/display';
import { Button } from '@/components/ui/button';
import { Tour } from '@/components/ui/tour';
import { SegmentPieChart, GroupMeansChart } from '@/shared/ui/survey/SurveyCharts';
import { ShareSurveyModal } from '@/shared/ui/survey/ShareSurveyModal';

export default {
  title: 'Reports/Results',
  id: 'reports-results',
  tags: ['autodocs'],
  parameters: {
    sourceFiles: [
      'src/components/ui/table.tsx', 'src/components/ui/accordion.tsx', 'src/components/ui/progress.tsx',
      'src/components/ui/DataTable.tsx', 'src/components/ui/display.tsx', 'src/components/ui/tour.tsx',
      'src/shared/ui/survey/SurveyCharts.tsx', 'src/shared/ui/survey/ShareSurveyModal.tsx',
    ],
  },
};

const data = [
  { label: 'Доставка', count: 40, percent: 40 },
  { label: 'Самовывоз', count: 60, percent: 60 },
];

function Report() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(2);
  const [loading, setLoading] = useState(false);
  return <div className="grid gap-4">
    <Breadcrumb items={[{ title: 'Опросы' }, { title: 'Получение заказа' }]} />
    <Statistic title="Ответы за неделю" value={100} />
    <Progress percent={80} />
    <div className="grid gap-4 md:grid-cols-2">
      <SegmentPieChart options={data} />
      <GroupMeansChart groups={data.map(item => ({ label: item.label, mean: item.count / 10 }))} />
    </div>
    <Button onClick={() => setLoading(!loading)}>Загрузка</Button>
    <Table rowKey="label" dataSource={[...data, { label: 'Курьер', count: 10, percent: 100 }].slice((page - 1) * pageSize, page * pageSize)}
      loading={loading} scroll={{ x: 480 }} pagination={{
        pageSize, total: 3, current: page, showSizeChanger: true, pageSizeOptions: [2, 3],
        onChange: (next, count) => { setPage(next); setPageSize(count); },
      }}
      columns={[
        { title: 'Способ', dataIndex: 'label', fixed: 'left', width: 180 },
        { title: 'Результаты', key: 'stats', children: [
          { title: 'Ответы', dataIndex: 'count', sorter: (a, b) => a.count - b.count },
          { title: 'Доля', dataIndex: 'percent', render: value => value + '%' },
        ] },
      ]}
      summary={rows => <Table.Summary><Table.Summary.Row>
        <Table.Summary.Cell index={0} colSpan={3}>Всего ответов на странице — {rows.reduce((sum, item) => sum + item.count, 0)}</Table.Summary.Cell>
      </Table.Summary.Row></Table.Summary>}
    />
    <Collapse items={[{ key: 'details', label: 'Как считали',
      children: <Descriptions items={[{ key: 'period', label: 'Период', children: 'Неделя' }]} /> }]} />
  </div>;
}

function SharingExample() {
  const [open, setOpen] = useState(false);
  return <>
    <Button onClick={() => setOpen(true)}>Поделиться</Button>
    <ShareSurveyModal open={open} onClose={() => setOpen(false)} publicToken="storybook-example" status="open" />
  </>;
}

function TourExample() {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  return <>
    <Button onClick={e => setTarget(e.currentTarget)}>Начать обучение</Button>
    {target && <Tour mask target={target} radius={12} title="Отчёт" description="Здесь появятся ответы."
      onClose={() => setTarget(null)}>
      <Button onClick={() => setTarget(null)}>Понятно</Button>
    </Tour>}
  </>;
}

export const Overview = { render: Report };
export const Sharing = { render: SharingExample };
export const Guide = { render: TourExample };
export const States = { render: () => <>
  <Steps current={1} items={[{ title: 'Опрос' }, { title: 'Результаты' }]} />
  <Empty description="Пока нет ответов" />
  <Result status="success" title="Ответ записан" />
</> };
