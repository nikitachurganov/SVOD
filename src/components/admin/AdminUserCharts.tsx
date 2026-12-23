import { useId, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { AdminPoint, AdminUserDynamics } from '../../types/admin';

type Metric = 'new' | 'verified' | 'total' | 'logins';

const PLOT_HEIGHT = 170;

const hour = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow' });
const day = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', timeZone: 'Europe/Moscow' });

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

const Plot = ({ title, points, metric, days }: { title: string; points: AdminPoint[]; metric: Metric; days: number }) => {
  const id = useId();
  const [active, setActive] = useState<number>();
  const format = days === 1 ? hour : day;
  const max = Math.max(1, ...points.map(p => p[metric] ?? 0));
  const x = (index: number) => points.length === 1 ? 150 : 5 + 290 * index / (points.length - 1);
  const y = (value: number) => 136 - value / max * 126;
  const groups: { x: number; y: number }[][] = [];
  points.forEach((point, index) => {
    const value = point[metric];
    if (value == null) return;
    if (!index || points[index - 1][metric] == null) groups.push([]);
    groups[groups.length - 1].push({ x: x(index), y: y(value) });
  });
  const point = active == null ? undefined : points[active];
  return <div className="sv-trend" style={{ height: PLOT_HEIGHT }} onMouseLeave={() => setActive(undefined)}>
    <svg viewBox="0 0 300 145" width="100%" height="145" preserveAspectRatio="none" aria-hidden>
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
        <stop stopColor="currentColor" stopOpacity=".32"/><stop offset="100%" stopColor="currentColor" stopOpacity="0"/>
      </linearGradient></defs>
      {[10, 52, 94, 136].map(v => <path key={v} d={'M0 ' + v + 'h300'} stroke="var(--app-border-secondary)" />)}
      {groups.map((group, i) => {
        const path = 'M' + group.map(p => p.x + ',' + p.y).join(' L');
        return group.length === 1 ? <circle key={i} cx={group[0].x} cy={group[0].y} r={3} fill="currentColor" /> :
          <g key={i}>
            <path d={path + ' V136 H' + group[0].x + ' Z'} fill={'url(#' + id + ')'} />
            <path d={path} fill="none" stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke" />
          </g>;
      })}
      {active != null && point && point[metric] != null && <circle cx={x(active)} cy={y(point[metric])} r={4} fill="currentColor" />}
    </svg>
    <div className="sv-trend-axis">
      {points.filter((_, i) => i === 0 || i === points.length - 1 || i === Math.floor(points.length / 2))
        .map(p => <span key={p.at}>{format.format(new Date(p.at))}</span>)}
    </div>
    <div className="sv-trend-values">
      {points.map((p, i) => <button key={p.at} type="button"
        tabIndex={i === 0 ? 0 : -1}
        onKeyDown={event => {
          if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            event.preventDefault();
            const next = event.key === 'ArrowRight' ? event.currentTarget.nextElementSibling : event.currentTarget.previousElementSibling;
            if (next instanceof HTMLElement) next.focus();
          }
        }}
        aria-label={title + ', ' + format.format(new Date(p.at)) + ' — ' + (p[metric] ?? 'нет данных')}
        onMouseEnter={() => setActive(i)} onClick={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(undefined)} />)}
    </div>
    {point && <output>{format.format(new Date(point.at))} · {point[metric] ?? 'Нет данных'}</output>}
  </div>;
};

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
