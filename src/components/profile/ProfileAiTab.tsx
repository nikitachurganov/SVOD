import { AccountSkeleton } from '@/shared/ui/skeletons/AccountSkeleton';
import { useEffect, useState } from 'react';
import { Tag } from '@/components/ui/tag';
import { statusTone } from '@/shared/ui/statusTone';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { getAiUsage } from '../../shared/api/billing.api';
import { MCP_PROFILE_PATH } from '../../shared/config/mcp';
import { useOrganization } from '../../shared/hooks/organization.hooks';
import { useSubscription } from '../../shared/hooks/subscription.hooks';
import { getAiQuota } from '../../shared/lib/aiQuota';
import { ApiOutlined } from '../../shared/ui/materialIcons';
import type { AiChargeUnit, AiUsageItem, AiUsagePage } from '../../types/billing';
import { AI_ACTION_LABELS, TOKENS_PER_CREDIT, creditsWord, formatDay, formatNumber, isUnlimited } from '../billing/billingFormat';
import { ProfileFeature } from './ProfileFeature';

const dateTime = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
const formatCreditsExact = (tokens: number) =>
  (tokens / TOKENS_PER_CREDIT).toLocaleString('ru-RU', { maximumFractionDigits: 3 });

function formatCharge(amount: number, unit: AiChargeUnit | null) {
  switch (unit) {
    case 'tokens_plus': return `${formatNumber(amount)} Токенов+`;
    case 'tokens': return `${formatNumber(amount)} бесплатных токенов`;
    case 'credit_tokens': {
      const credits = amount / TOKENS_PER_CREDIT;
      return `${formatCreditsExact(amount)} ${Number.isInteger(credits) ? creditsWord(credits) : 'кредита'} ИИ`;
    }
    default: return formatNumber(amount);
  }
}

function BalanceItem({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0 rounded-lg bg-muted/50 px-3 py-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="m-0 mt-1 text-lg font-semibold [overflow-wrap:anywhere]">{value}</dd>
      {note && <dd className="m-0 mt-1 text-xs text-muted-foreground">{note}</dd>}
    </div>
  );
}

function AiBalance({ teamBilling }: { teamBilling: boolean }) {
  const { activeOrganization } = useOrganization();
  const { team, subscription, isLoading, refresh } = useSubscription();

  if (teamBilling && !activeOrganization) {
    return <p className="m-0 text-muted-foreground">Выберите команду, чтобы увидеть её тариф и остатки.</p>;
  }
  if ((teamBilling && !team) || (!teamBilling && !subscription)) {
    return isLoading ? <AccountSkeleton section="balance" /> : (
      <Alert
        type="warning"
        title="Не удалось загрузить тариф"
        action={<Button variant="outline" size="sm" onClick={() => void refresh()}>Повторить</Button>}
      />
    );
  }
  if (teamBilling && team) {
    const plan = team.subscription;
    return (
      <>
        <p className="mt-0 mb-3 text-sm text-muted-foreground">
          {activeOrganization?.name} · {team.plan_title ?? 'Бесплатный тариф'}
          {team.period_end && ` · действует до ${formatDay(team.period_end)}`}
        </p>
        <dl className="m-0 grid gap-2 min-[540px]:grid-cols-3">
          {plan && (
            <BalanceItem
              label="Токены+ по тарифу"
              value={`${formatNumber(plan.remaining)} из ${formatNumber(plan.quota)}`}
              note={plan.resets_at ? `Обновятся ${formatDay(plan.resets_at)}` : undefined}
            />
          )}
          {(plan || team.purchased_tokens > 0) && (
            <BalanceItem label="Токены+ из пакетов" value={formatNumber(team.purchased_tokens)} note="Без срока действия" />
          )}
          <BalanceItem
            label="Бесплатные токены"
            value={`${formatNumber(team.free.remaining)} из ${formatNumber(team.free.quota)}`}
            note={team.ai_mode === 'free' && team.free.resets_at
              ? `Обновятся ${formatDay(team.free.resets_at)}`
              : 'Доступны в бесплатном режиме'}
          />
        </dl>
      </>
    );
  }
  if (!subscription) return null;
  const quota = getAiQuota(subscription);
  const unlimited = !subscription.billing_enabled || isUnlimited(quota.max);
  return (
    <>
      <p className="mt-0 mb-3 text-sm text-muted-foreground">Личный тариф · {subscription.plan.title}</p>
      <dl className="m-0 grid gap-2 min-[540px]:grid-cols-2">
        <BalanceItem
          label="Кредиты ИИ по тарифу"
          value={unlimited ? 'Без ограничений' : `${formatCreditsExact(quota.remaining)} из ${formatCreditsExact(quota.max)}`}
          note={quota.resetsAt ? `Период заканчивается ${formatDay(quota.resetsAt)}` : undefined}
        />
        {subscription.usage.ai_extra_tokens > 0 && (
          <BalanceItem label="Кредиты ИИ из пакетов" value={formatCreditsExact(subscription.usage.ai_extra_tokens)} />
        )}
      </dl>
    </>
  );
}

function ModelTokens({ input, output }: { input: number; output: number }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">Токены модели</dt>
      <dd className="m-0 mt-1 text-sm font-medium tabular-nums">{formatNumber(input + output)}</dd>
      {(input !== 0 || output !== 0) && (
        <dd className="m-0 mt-1 text-xs text-muted-foreground tabular-nums">
          <span className="inline-block">Вход {formatNumber(input)}</span>
          <span aria-hidden="true"> · </span>
          <span className="inline-block">Выход {formatNumber(output)}</span>
        </dd>
      )}
    </div>
  );
}

function QuotaCharges({ charges }: { charges: AiUsagePage['charges_30d'] }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">Списание из квоты</dt>
      {charges.length === 0 && <dd className="m-0 mt-1 text-sm">Без списания</dd>}
      {charges.map(({ amount, unit }) => (
        <dd key={unit ?? 'legacy'} className="m-0 mt-1 text-sm font-medium tabular-nums">
          {formatCharge(amount, unit)}
          {unit === null && (
            <span className="mt-1 block text-xs font-normal text-muted-foreground">Единица списания не сохранена</span>
          )}
        </dd>
      ))}
    </div>
  );
}

function UsageRow({ item }: { item: AiUsageItem }) {
  const charges = item.charged_tokens === null ? [] : [{ amount: item.charged_tokens, unit: item.charge_unit }];
  return (
    <li className="grid gap-3 px-3 py-4 @min-[560px]:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] @min-[560px]:gap-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="m-0 text-sm font-semibold">{AI_ACTION_LABELS[item.action] ?? 'Действие с ИИ'}</p>
          {item.status !== 'ok' && <Tag tone={statusTone("error")} className="m-0">Сбой</Tag>}
        </div>
        <time className="mt-1 block text-xs text-muted-foreground" dateTime={item.created_at}>
          {dateTime.format(new Date(item.created_at))}
        </time>
        {item.model && <p className="m-0 mt-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">{item.model}</p>}
      </div>
      <dl className="m-0 grid gap-3 @min-[360px]:grid-cols-2 @min-[560px]:gap-4">
        <ModelTokens input={item.prompt_tokens} output={item.completion_tokens} />
        <QuotaCharges charges={charges} />
      </dl>
    </li>
  );
}

export function ProfileAiTab() {
  const { activeOrganization, isLoading: loadingOrganization } = useOrganization();
  const { team, subscription, isLoading: loadingBalance } = useSubscription();
  const organizationId = activeOrganization?.id;
  const [history, setHistory] = useState<AiUsagePage | null>(null);
  const [request, setRequest] = useState<{ cursor: string | null }>({ cursor: null });
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const loading = status === 'loading';
  const error = status === 'error';
  const waitingForTeam = !organizationId && loadingOrganization;
  const hasBalanceMode = Boolean(history || team || subscription?.billing_enabled === false);

  useEffect(() => {
    if (waitingForTeam) return;
    const controller = new AbortController();
    getAiUsage(organizationId, request.cursor, controller.signal).then((page) => {
      if (controller.signal.aborted) return;
      setHistory((previous) => ({
        ...page,
        items: previous && request.cursor ? [...previous.items, ...page.items] : page.items,
      }));
      setStatus('ready');
    }).catch(() => {
      if (controller.signal.aborted) return;
      setStatus('error');
    });
    return () => controller.abort();
  }, [organizationId, request, waitingForTeam]);

  const load = (cursor: string | null) => {
    setStatus('loading');
    setRequest({ cursor });
  };

  return (
    <div className="profile-page__panel text-foreground">
      <section className="profile-page__section" aria-labelledby="profile-ai-balance">
        <h3 id="profile-ai-balance" className="profile-page__section-title">Тариф и остатки</h3>
        {loadingBalance || (!hasBalanceMode && loading)
          ? <AccountSkeleton section="balance" />
          : hasBalanceMode ? <AiBalance teamBilling={history?.team_billing_enabled ?? Boolean(team)} />
          : <p className="m-0 text-muted-foreground">Данные о тарифе пока недоступны.</p>}
      </section>
      <section className="profile-page__section @container" aria-labelledby="profile-ai-history">
        <h3 id="profile-ai-history" className="profile-page__section-title">История использования</h3>
        {error && (
          <Alert
            type="error"
            title="Не удалось загрузить историю"
            className="mb-3"
            action={<Button variant="outline" size="sm" onClick={() => load(request.cursor)}>Повторить</Button>}
          />
        )}
        {!history && loading && <AccountSkeleton section="usage" />}
        {history && (
          <>
            <p className="mt-0 mb-3 text-sm text-muted-foreground">
              {history.team_billing_enabled && activeOrganization
                ? `Ваши действия в команде «${activeOrganization.name}»`
                : 'Ваши действия во всех тестах'}
            </p>
            <div className="mb-5 rounded-lg bg-muted/50 px-3 py-3">
              <h4 className="m-0 mb-2 text-sm font-semibold">Итоги за последние 30 дней</h4>
              <dl className="m-0 grid gap-3 @min-[360px]:grid-cols-2">
                <ModelTokens input={history.prompt_tokens_30d} output={history.completion_tokens_30d} />
                <QuotaCharges charges={history.charges_30d} />
              </dl>
            </div>
            <h4 id="profile-ai-operations" className="m-0 mb-2 text-sm font-semibold">Операции за всё время</h4>
            {history.items.length === 0 ? <p className="m-0 text-sm text-muted-foreground">Действий с ИИ пока нет.</p> : (
              <ul role="list" className="m-0 list-none divide-y divide-border rounded-lg border border-border p-0" aria-labelledby="profile-ai-operations">
                {history.items.map((item) => <UsageRow key={item.id} item={item} />)}
              </ul>
            )}
            {loading && <AccountSkeleton section="operations" />}
            {history.next_cursor && !error && !loading && (
              <Button variant="outline" className="mt-3" onClick={() => load(history.next_cursor)}>
                Показать ещё
              </Button>
            )}
          </>
        )}
      </section>
      <section className="profile-page__section" aria-label="Подключение MCP">
        <ProfileFeature
          icon={<ApiOutlined />}
          title="Подключение MCP"
          description="Дайте Claude, Cursor или ChatGPT доступ к тестам выбранной команды."
        >
          <Button asChild variant="outline"><Link to={MCP_PROFILE_PATH}>Настроить MCP</Link></Button>
        </ProfileFeature>
      </section>
    </div>
  );
}
