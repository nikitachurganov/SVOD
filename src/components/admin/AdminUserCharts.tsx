import { lazy, Suspense } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { AreaConfig } from '@ant-design/charts';
import { Badge } from '@/components/ui/badge';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useThemeMode } from '../../shared/context/theme.context';
import { ChartSkeleton } from '../../shared/ui/skeletons/PageSkeletons';
import type { AdminPoint, AdminUserDynamics } from '../../types/admin';

type Metric = 'new' | 'verified' | 'total' | 'logins';

const PLOT_HEIGHT = 170;

// The chart library is heavy: it is fetched only when a chart is drawn
const LazyArea = lazy(() => import('@ant-design/charts').then((m) => ({ default: m.Area })));

const hour = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow' });
const day = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', timeZone: 'Europe/Moscow' });

/** The hover card of a shadcn chart, put on the library's own markup */
const TOOLTIP_CSS = {
  '.g2-tooltip': {
    background: 'var(--popover)',
    border: '1px solid var(--border)',
    'border-radius': '8px',
    'box-shadow': '0 8px 24px rgb(0 0 0 / 0.12)',
    padding: '8px 10px',
    'font-size': '12px',
    opacity: '1',
  },
  '.g2-tooltip-title': { color: 'var(--popover-foreground)', 'font-weight': '500' },
  '.g2-tooltip-list-item-name-label': { color: 'var(--muted-foreground)' },
  '.g2-tooltip-list-item-value': { color: 'var(--popover-foreground)', 'font-weight': '600' },
  '.g2-tooltip-list-item-marker': { 'border-radius': '2px' },
};

/** The change against the period before; the arrow and the sign say the direction as well as the colour */
const Change = ({ current, previous }: { current: number; previous: number }) => {
  const difference = current - previous;
  if (difference === 0) {
    return (
      <Badge variant="outline" className="text-muted-foreground">
        без изменений
      </Badge>
    );
  }
  const grew = difference > 0;
  const Arrow = grew ? ArrowUp : ArrowDown;
  const percent = previous > 0 ? ` (${Math.round((Math.abs(difference) / previous) * 100)} %)` : '';
  return (
    <Badge variant="outline" className={cn(grew ? 'text-[var(--app-success)]' : 'text-destructive')}>
      <Arrow aria-hidden="true" />
      {grew ? '+' : '−'}
      {Math.abs(difference)}
      {percent}
    </Badge>
  );
};

/** The current period as a smooth line over a fading fill: hours of today, or days */
const Plot = ({ title, points, metric, days }: { title: string; points: AdminPoint[]; metric: Metric; days: number }) => {
  const dark = useThemeMode().themeMode === 'dark';
  // The chart draws on a canvas, so the colours of the theme are read here and passed in
  const css = getComputedStyle(document.documentElement);
  const line = css.getPropertyValue('--app-link').trim() || '#c2410c';
  const muted = css.getPropertyValue('--app-text-secondary').trim() || '#6b7280';
  const grid = css.getPropertyValue('--app-border-secondary').trim() || '#e5e7eb';
  // The fill fades into the same colour with no opacity: "transparent" is a clear black and greys it on the way
  const clear = /^#[0-9a-f]{6}$/i.test(line) ? `${line}00` : 'rgba(255, 255, 255, 0)';
  const format = days === 1 ? hour : day;
  const data = points.map((point) => ({ at: format.format(new Date(point.at)), value: point[metric] }));
  // Four equal steps of at least one: the guide lines fall on whole people
  const step = Math.max(1, Math.ceil(Math.max(0, ...data.map((row) => row.value ?? 0)) / 4));
  const ticks = [0, 1, 2, 3, 4].map((index) => index * step);
  // A mark only for a value too lonely to make a line
  const lonely = data.filter((row) => row.value !== null).length < 2;
  const config: AreaConfig = {
    theme: dark ? 'classicDark' : 'classic',
    data,
    xField: 'at',
    yField: 'value',
    height: PLOT_HEIGHT,
    autoFit: true,
    // Monotone: the curve never dips below zero or overshoots a value
    shapeField: 'smooth',
    style: { fill: `linear-gradient(-90deg, ${clear} 0%, ${line} 100%)`, fillOpacity: 0.35 },
    line: { style: { stroke: line, lineWidth: 2 } },
    point: lonely ? { shapeField: 'point', style: { fill: line, stroke: line, r: 4 } } : undefined,
    // x is a list of labels: left to guess, the library reads "01:00" as a moment and marks its own
    scale: { x: { type: 'point' }, y: { domainMin: 0, domainMax: ticks[4], tickMethod: () => ticks } },
    // As in shadcn charts: dates under the plot, thin guide lines, no value axis (the hover tells it)
    axis: {
      x: { title: false, tick: false, line: false, labelFill: muted, labelAutoRotate: false, labelAutoHide: true },
      y: { title: false, tick: false, label: false, gridStroke: grid, gridStrokeOpacity: 1, gridLineDash: [0, 0] },
    },
    tooltip: { title: (row: { at: string }) => row.at, items: [{ channel: 'y', name: title }] },
    interaction: { tooltip: { css: TOOLTIP_CSS } },
    legend: false,
  };
  return (
    <Suspense fallback={<ChartSkeleton height={PLOT_HEIGHT} />}>
      <LazyArea {...config} />
    </Suspense>
  );
};

/** One figure of the period with its change, and its line */
const ChartCard = ({
  title,
  metric,
  data,
  hint,
}: {
  title: string;
  metric: Metric;
  data: AdminUserDynamics;
  hint?: string;
}) => {
  const current = data.current[metric] ?? 0;
  const previous = data.previous[metric];
  const hasLine = data.points.some((point) => point[metric] !== null);

  return (
    // The canvas of the chart must be able to shrink with its column
    <Card className="min-w-0">
      <CardHeader>
        <CardDescription>
          <h4 className="m-0 text-sm font-normal">{title}</h4>
        </CardDescription>
        <CardTitle className="text-3xl font-semibold tabular-nums">{current}</CardTitle>
        {previous === null ? null : (
          <CardAction>
            <Change current={current} previous={previous} />
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <div className="h-[170px]">
          {hasLine ? (
            // Drawn anew for another period: updated in place, marks of the previous one stay behind
            <Plot key={data.days} title={title} points={data.points} metric={metric} days={data.days} />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
              Пока нет данных для графика
            </div>
          )}
        </div>
        {hint ? <div className="mt-2 text-xs text-muted-foreground">{hint}</div> : null}
      </CardContent>
    </Card>
  );
};

interface Props {
  data: AdminUserDynamics;
  /** Everyone with a confirmed email, whenever they confirmed it */
  verifiedTotal: number;
  /** The day the journal of sign-ins began, YYYY-MM-DD; null while it is empty */
  loginsSince: string | null;
}

export const AdminUserCharts = ({ data, verifiedTotal, loginsSince }: Props) => {
  // Said only while the journal does not reach back over the whole period
  const journalHint =
    loginsSince === null
      ? 'История заходов по дням начнёт копиться со следующего входа'
      : loginsSince > data.current.date_from
        ? `История заходов по дням ведётся с ${day.format(new Date(loginsSince))}`
        : undefined;

  return (
    <div className="admin-chart-grid">
      <ChartCard title="Новые пользователи" metric="new" data={data} />
      <ChartCard
        title="Подтвердили почту"
        metric="verified"
        data={data}
        hint={`Всего с подтверждённой почтой: ${verifiedTotal} из ${data.current.total}`}
      />
      <ChartCard title="Всего пользователей" metric="total" data={data} />
      <ChartCard title="Заходили" metric="logins" data={data} hint={journalHint} />
    </div>
  );
};
