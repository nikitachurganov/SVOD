import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useSubscription } from '../../shared/hooks/subscription.hooks';
import { getAiQuota } from '../../shared/lib/aiQuota';
import { formatCredits, formatNumber, formatTokens, isUnlimited } from '../billing/billingFormat';
import type { UsageMetric } from '../../types/billing';
import { cn } from '@/lib/utils';

interface LimitRow {
  label: string;
  monthly?: boolean;
  /** «132 тыс.», «12» — what is left, in the unit of the row */
  left: string;
  usedPercent: number;
  reset: string | null;
  /** Less than a fifth is left, or nothing at all */
  warn: boolean;
}

const AI_LABEL = { credits: 'Кредиты ИИ', tokens_plus: 'Токены+', tokens: 'Токены ИИ' } as const;

const DAY_MS = 24 * 60 * 60 * 1000;

/** «Сброс в 20:10» within a day, «Сброс 27 дек.» later */
const resetText = (iso: string | null): string | null => {
  if (!iso) return null;
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return null;
  const soon = at.getTime() - Date.now() < DAY_MS;
  return soon
    ? `Сброс в ${at.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`
    : `Сброс ${at.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}`;
};

const percentOf = (used: number, max: number) => (max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0);

/** A plan limit that exists: the server stands in a huge number for «no limit» */
const planRow = (label: string, metric: UsageMetric): LimitRow | null => {
  if (metric.max <= 0 || isUnlimited(metric.max)) return null;
  const remaining = Math.max(metric.max - metric.used, 0);
  return {
    label,
    left: formatNumber(remaining),
    usedPercent: percentOf(metric.used, metric.max),
    reset: resetText(metric.resets_at ?? null),
    warn: remaining <= metric.max * 0.2,
  };
};

/**
 * What is left of the plan, under «Обновить план»: the plan's name, then for the AI allowance and each limit
 * that is not unlimited — what is left, a bar of what is used and when it starts over.
 */
export const SidebarLimits = ({ collapsed, className }: { collapsed?: boolean; className?: string }) => {
  const { subscription, team } = useSubscription();
  const quota = getAiQuota(subscription, team);

  const rows: LimitRow[] = [];
  if (quota.visible && quota.max > 0) {
    const format = quota.unit === 'credits' ? formatCredits : formatTokens;
    rows.push({
      label: AI_LABEL[quota.unit],
      monthly: team?.ai_mode === 'free' || (!!team?.subscription && !team.purchased_tokens),
      left: format(quota.remaining),
      usedPercent: percentOf(quota.used, quota.max),
      reset: resetText(quota.resetsAt),
      warn: quota.low || quota.exhausted || quota.suspended,
    });
  }
  if (subscription?.billing_enabled) {
    const { active_surveys: surveys, responses, projects } = subscription.usage;
    for (const row of [
      planRow('Открытые опросы', surveys),
      planRow('Ответы', responses),
      planRow('Проекты', projects),
    ]) {
      if (row) rows.push(row);
    }
  }
  if (!rows.length) return null;

  const plan = team ? team.plan_title ?? 'Бесплатный' : subscription?.plan.title;
  return <SidebarLimitsCard plan={plan} rows={rows} collapsed={collapsed} className={className} />;
};

interface SidebarLimitsCardProps {
  plan?: string;
  rows: LimitRow[];
  collapsed?: boolean;
  className?: string;
}

export const SidebarLimitsCard = ({ plan, rows, collapsed, className }: SidebarLimitsCardProps) => {
  const [open, setOpen] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const card = (
    <section className={cn('rounded-lg bg-background', !collapsed && className)} aria-label="Лимиты тарифа">
      <div className="flex flex-col gap-3 p-3">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="min-w-0 truncate text-muted-foreground">Лимиты{plan ? ` · ${plan}` : ''}</span>
          <Link
            to="/settings?tab=plans"
            onClick={() => setOpen(false)}
            className="inline-flex shrink-0 font-medium text-foreground/80 transition-colors hover:text-foreground"
          >
            Тарифы
          </Link>
        </div>
        {rows.map(({ label, left, usedPercent, reset, warn }) => (
          <div key={label} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="truncate font-medium text-foreground/90">{label}</span>
              <span className={cn('shrink-0 tabular-nums', warn ? 'text-limits-warning' : 'text-muted-foreground')}>
                осталось {left}
              </span>
            </div>
            <div
              className="h-1 overflow-hidden rounded-full bg-black/10 dark:bg-white/10"
              role="meter"
              aria-label={`${label}: израсходовано ${usedPercent}%, осталось ${left}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={usedPercent}
            >
              <div
                className={cn('h-full rounded-full', warn ? 'bg-limits-warning' : 'bg-[#fc8507]')}
                style={{ width: `${usedPercent}%` }}
              />
            </div>
            <div className="flex justify-between gap-2 text-[11px] text-muted-foreground tabular-nums">
              <span className="truncate">{reset ?? 'Без сброса'}</span>
              <span className="shrink-0">{usedPercent} %</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
  if (!collapsed) return card;

  // AI is first when available, followed by any other metered resources.
  const { label, monthly, usedPercent, warn } = rows[0];
  const hint = `${monthly ? 'Месячный лимит' : label} · осталось ${100 - usedPercent} %`;
  return (
    <Popover open={open} onOpenChange={(next) => { setHintOpen(false); setOpen(next); }}>
      <Tooltip open={hintOpen && !open} onOpenChange={setHintOpen}>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className={cn('focus-visible:-outline-offset-2', className)}
              aria-label={`Лимиты тарифа. ${hint}`}
            >
              <svg viewBox="0 0 24 24" className={cn('size-6', warn ? 'text-limits-warning' : 'text-muted-foreground')} aria-hidden="true">
                <g fill="none" stroke="currentColor" strokeWidth="1.75">
                  <circle cx="12" cy="12" r="11" opacity=".22" />
                  <circle cx="12" cy="12" r="11" pathLength="100" strokeDasharray="100"
                    strokeDashoffset={usedPercent} transform="rotate(-90 12 12)" />
                </g>
                <rect x="8.5" y="8.5" width="7" height="7" rx="1" transform="rotate(45 12 12)"
                  fill="currentColor" opacity={warn ? 1 : 0.35} />
              </svg>
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="top" sideOffset={4} collisionPadding={8}
          className="rounded-full border border-border bg-background text-foreground shadow-md [&_svg]:hidden">
          {hint}
        </TooltipContent>
      </Tooltip>
      <PopoverContent side="right" align="end" sideOffset={12} collisionPadding={8} aria-label="Лимиты тарифа"
        className="max-h-[var(--radix-popover-content-available-height)] w-60 overflow-y-auto p-0">
        {card}
      </PopoverContent>
    </Popover>
  );
};
