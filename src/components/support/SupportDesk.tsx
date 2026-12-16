import { useEffect, useState } from 'react';
import { Checkbox, Empty, Input, Pagination, Select, Skeleton, Tag } from 'antd';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { adminAction, adminErrorText, adminList, telegramState } from '@/shared/api/admin.api';
import type { Audit, Delivery, Payment, Support, Telegram, Ticket, Totals } from '@/types/support';
import type { Paged } from '@/types/admin';
import { paymentStates, product, reasons, rub, stamp, states, options } from './labels';
import { Grant, PaymentCard, TicketCard } from './SupportDetails';
import { AuditLog } from './AuditLog';
import { channels, events } from './auditLabels';
import './support.css';

export function TelegramSettings() {
  const [state, set] = useState<Telegram>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [rev, load] = useState(0);
  useEffect(() => {
    let active = true;
    const refresh = () =>
      telegramState()
        .then((d) => {
          if (active) {
            set((prev) => ({ ...d, code: d.telegram_id || !d.code_valid ? undefined : prev?.code }));
            setError('');
          }
        })
        .catch(() => {
          if (active) setError('Не удалось проверить подключение');
        });
    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [rev]);
  async function send(action: string, body: object = {}) {
    setBusy(true);
    setError('');
    try {
      set(await adminAction<Telegram>('telegram/' + action, body));
      if (action === 'test') toast.success('Сообщение поставлено в очередь');
    } catch (e) {
      setError(adminErrorText(e, 'Обновите состояние подключения'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="support-card support-stack">
      <h3>Telegram для администраторов</h3>
      {error && <div role="alert">{error}</div>}
      {state && (
        <>
          {state.telegram_id && <strong>Telegram ID {state.telegram_id}</strong>}
          {!state.enabled ? (
            <span>Бот отключён</span>
          ) : state.linked ? (
            <>
              <Checkbox.Group
                disabled={busy}
                options={options(state.events)}
                value={state.preferences}
                onChange={(values) => send('preferences', { preferences: values })}
              />
              <Button disabled={busy} onClick={() => send('test')}>
                Отправить тестовое сообщение
              </Button>
            </>
          ) : state.telegram_id ? (
            <Button
              disabled={busy}
              type="primary"
              onClick={() => send('confirm', { telegram_id: state.telegram_id })}
            >
              Подтвердить этот ID
            </Button>
          ) : (
            <>
              <div>
                Отправьте одноразовый код в личный чат с ботом СВОДа. Сверьте ID и подтвердите его здесь. Код
                действует пять минут.
              </div>
              {state.code && <code>{state.code}</code>}
              <Button type="primary" disabled={busy} onClick={() => send('code')}>
                Получить код
              </Button>
            </>
          )}
          {state.telegram_id && (
            <Button disabled={busy} danger onClick={() => send('revoke')}>
              Отозвать доступ
            </Button>
          )}
        </>
      )}
      <Button onClick={() => load((n) => n + 1)}>Обновить</Button>
    </div>
  );
}

type Mode = 'payments' | 'refunds' | 'audit' | 'deliveries';
type Item = Payment | Ticket | Audit | Delivery;
type Page = Paged<Item> & { totals?: Totals[] };
const resources = {
  payments: 'payments',
  refunds: 'refund-requests',
  audit: 'support-audit',
  deliveries: 'deliveries',
};
type Actions = {
  openUser: (id: string) => void;
  select: (kind: 'payment' | 'request', id: string) => void;
  retry: (id: string) => void;
};

export function SupportRows({
  data,
  error,
  busy,
  actions,
  support,
}: {
  data?: Page;
  error: string;
  busy: boolean;
  actions: Actions;
  support: Support;
}) {
  const rows = data?.items;
  const isAudit = rows?.length && rows.every((r): r is Audit => 'event' in r);
  return (
    <div className="support-stack">
      {error && <div role="alert">{error}</div>}
      {!data && busy && <Skeleton active />}
      {data?.totals?.map((t) => (
        <div className="support-totals" key={t.currency}>
          <div>
            Оплат<strong>{t.count}</strong>
          </div>
          <div>
            Поступило<strong>{rub(t.amount_kopecks, t.currency)}</strong>
          </div>
          <div>
            Возвращено<strong>{rub(t.refunded_kopecks, t.currency)}</strong>
          </div>
          <div>
            Остаток<strong>{rub(t.net_kopecks, t.currency)}</strong>
          </div>
        </div>
      ))}
      {data && !data.items.length && !error && <Empty description="По этим условиям ничего нет" />}
      {isAudit ? (
        <AuditLog rows={rows} />
      ) : (
        <div className="support-list">
          {data?.items.map((r) => {
            if ('payer_email' in r)
              return (
                <article key={r.id}>
                  <div>
                    <strong>{rub(r.amount_kopecks, r.currency)}</strong>
                    <small>
                      {!r.paid_at && 'Создан '}
                      {stamp(r.paid_at ?? r.created_at)}
                    </small>
                  </div>
                  <div>
                    {r.user_id ? (
                      <Button type="link" size="small" onClick={() => actions.openUser(r.user_id!)}>
                        {r.payer_name || 'Плательщик'}
                      </Button>
                    ) : (
                      'Аккаунт удалён'
                    )}
                    <small>{r.payer_email}</small>
                  </div>
                  <div>
                    {product(r)} × {r.seats}
                    <small>
                      {r.organization ??
                        (r.purchase_model === 'personal'
                          ? 'Личная покупка'
                          : r.purchase_model === 'team'
                            ? 'Команда удалена'
                            : 'Неясный владелец')}
                    </small>
                  </div>
                  <div>
                    <Tag>{paymentStates[r.status]}</Tag>
                    {r.is_test && <Tag>Тест</Tag>}
                    <Grant p={r} />
                    {r.check_error && <small>{r.check_error}</small>}
                    {r.refunded_kopecks > 0 && r.purchase_model === 'team' && !r.team_review_by && (
                      <Tag color="warning">Проверить баланс</Tag>
                    )}
                  </div>
                  <div>
                    {r.refunded_kopecks > 0
                      ? (r.refunded_kopecks === r.amount_kopecks ? 'Полный' : 'Частичный') +
                        ' возврат ' +
                        rub(r.refunded_kopecks, r.currency)
                      : 'Без возврата'}
                    <small>Остаток {rub(r.amount_kopecks - r.refunded_kopecks, r.currency)}</small>
                    <a href={'/admin?tab=refunds&status=all&payment_id=' + r.id}>Заявки по платежу</a>
                  </div>
                  <Button size="small" onClick={() => actions.select('payment', r.id)}>
                    Платёж
                  </Button>
                </article>
              );
            if ('payment' in r) {
              const hours = (r.waiting_seconds ?? 0) / 3600;
              return (
                <article key={r.id} className={!r.first_reply_at && hours >= 3 ? 'support-late' : ''}>
                  <div>
                    <strong>№В-{r.number}</strong>
                    <small>{stamp(r.submitted_at)}</small>
                  </div>
                  <div>
                    {r.full_name}
                    <small>{r.email}</small>
                  </div>
                  <div>
                    {rub(r.payment.amount_kopecks, r.payment.currency)}
                    <small>{reasons[r.reason]}</small>
                  </div>
                  <div>
                    {states[r.status]}
                    <small>{support.admins.find((a) => a.id === r.assignee_id)?.name ?? 'Не назначен'}</small>
                  </div>
                  <div>
                    {r.source === 'mail' ? 'Почта' : 'Кабинет'}
                    <small>
                      {r.first_reply_at ? 'Ответ через ' : 'Ожидает '}
                      {hours.toFixed(1)} раб. ч
                    </small>
                  </div>
                  <Button size="small" onClick={() => actions.select('request', r.id)}>
                    Открыть
                  </Button>
                </article>
              );
            }
            if ('event_key' in r)
              return (
                <article key={r.id}>
                  <div>
                    {r.channel} · {r.result}
                  </div>
                  <div>{r.event_key}</div>
                  <div>{stamp(r.created_at)}</div>
                  <div>Попыток {r.attempts}</div>
                  <div>Повтор {stamp(r.next_try)}</div>
                  {r.result === 'failed' && <Button onClick={() => actions.retry(r.id)}>Повторить</Button>}
                </article>
              );
            return null;
          })}
        </div>
      )}
    </div>
  );
}

export function SupportDesk({
  tab,
  support,
  openUser,
  changed,
}: {
  tab: Mode | 'telegram';
  support: Support;
  openUser: (id: string) => void;
  changed: () => void;
}) {
  const [params, update] = useSearchParams();
  const [data, setData] = useState<Page>();
  const [stampAt, setStamp] = useState('');
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [rev, reload] = useState(0);
  const audit = tab === 'audit';
  const [extended, setExtended] = useState(() =>
    ['actor_id', 'customer_id', 'object_id'].some((k) => params.has(k)),
  );
  const payment = tab === 'payments';
  const refund = tab === 'refunds';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const filters = Object.fromEntries(params);
  const deepPayment = payment ? filters.payment_id : filters.card_payment;
  const deepRequest = refund ? filters.request_id : filters.card_request;
  const query = { ...filters, page } as Record<string, unknown>;
  for (const k of ['tab', 'card_request', 'card_payment', 'request_id']) delete query[k];
  if (payment) delete query.payment_id;
  const key = JSON.stringify(query);
  const mode = filters.mode || 'income';
  const refresh = () => {
    reload((v) => v + 1);
    changed();
  };
  useEffect(() => {
    if (tab === 'telegram') return;
    let active = true;
    let controller: AbortController;
    const load = () => {
      controller?.abort();
      const current = new AbortController();
      controller = current;
      setBusy(true);
      adminList<Item>(resources[tab], JSON.parse(key), current.signal)
        .then((result) => {
          if (active && !current.signal.aborted) {
            setData(result);
            setStamp(new Date().toISOString());
            setError('');
          }
        })
        .catch((e) => {
          if (active && !current.signal.aborted)
            setError(adminErrorText(e, 'Не удалось обновить список. Проверьте фильтры и повторите.'));
        })
        .finally(() => {
          if (active && !current.signal.aborted) setBusy(false);
        });
    };
    const start = setTimeout(load, 250);
    const visible = () => {
      if (!document.hidden) load();
    };
    const interval = setInterval(visible, 30000);
    document.addEventListener('visibilitychange', visible);
    return () => {
      active = false;
      controller?.abort();
      clearTimeout(start);
      clearInterval(interval);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [tab, key, rev]);
  if (tab === 'telegram') return <TelegramSettings />;
  const set = (changes: Record<string, string | undefined>, reset = true) => {
    const next = new URLSearchParams(params);
    if (reset) next.delete('page');
    for (const [k, v] of Object.entries(changes))
      if (v) next.set(k, v);
      else next.delete(k);
    update(next, { replace: true });
  };
  const close = () =>
    set(
      {
        [payment ? 'payment_id' : 'card_payment']: undefined,
        [refund ? 'request_id' : 'card_request']: undefined,
      },
      false,
    );
  const select: Actions['select'] = (kind, id) =>
    set(
      {
        [payment ? 'payment_id' : 'card_payment']: kind === 'payment' ? id : undefined,
        [refund ? 'request_id' : 'card_request']: kind === 'request' ? id : undefined,
      },
      false,
    );
  const retry = async (id: string) => {
    try {
      await adminAction('deliveries/' + id + '/retry', {});
      refresh();
    } catch {
      toast.error('Повтор недоступен');
    }
  };
  const text = (k: string, label: string, type = 'text') => (
    <label>
      {label}
      <Input type={type} allowClear value={filters[k] ?? ''} onChange={(e) => set({ [k]: e.target.value })} />
    </label>
  );
  const pick = (k: string, label: string, choices: Record<string, string>, fallback?: string) => (
    <label>
      {label}
      <Select
        aria-label={label}
        showSearch={k === 'event' ? { optionFilterProp: 'label' } : false}
        allowClear={!fallback}
        placeholder="Все"
        value={filters[k] || fallback}
        options={options(choices)}
        onChange={(v) => set({ [k]: v })}
      />
    </label>
  );
  const props = { support, openUser, changed: refresh, close, select };
  return (
    <div className="support-stack">
      <div className="support-row">
        {payment &&
          options({ income: 'Поступления', all: 'Все попытки', review: 'Требуют проверки' }).map(
            ({ value, label }) => (
              <Button
                size="small"
                key={value}
                type={value === mode ? 'primary' : 'default'}
                onClick={() => set({ mode: value, status: undefined, test: undefined })}
              >
                {label}
              </Button>
            ),
          )}
        <Button size="small" loading={busy} onClick={refresh}>
          Обновить
        </Button>
        <Button size="small" type="text" onClick={() => update({ tab })}>
          Сбросить фильтры
        </Button>
        {audit && (
          <Button size="small" aria-expanded={extended} onClick={() => setExtended(!extended)}>
            {extended ? 'Скрыть фильтры ID' : 'Ещё фильтры'}
          </Button>
        )}
        <small>{stampAt && 'Обновлено ' + stamp(stampAt)}</small>
      </div>
      {tab !== 'deliveries' && (
        <div className={audit ? 'support-filters audit-filters' : 'support-filters'}>
          {audit && (
            <>
              {text('search', 'Имя, ID или № заявки')}
              {pick('event', 'Действие', events)}
              {pick('channel', 'Канал', channels)}
            </>
          )}
          {(payment || refund) && text('q', payment ? 'Почта или ID' : 'Номер, почта или платёж')}
          {payment && (filters.q || filters.user_id) ? (
            <div>Поиск за всю историю</div>
          ) : (
            <>
              {text('start', 'С даты, мск', 'date')}
              {text('end', 'По дату, мск', 'date')}
            </>
          )}
          {payment && (
            <>
              {mode !== 'income' && pick('status', 'Статус', paymentStates)}
              {pick('applied', 'Начисление', { true: 'Начислено', false: 'Не начислено' })}
              {pick('refund', 'Возврат', { none: 'Нет', partial: 'Частичный', full: 'Полный' })}
              {text('plan', 'Код тарифа')}
              {text('user_id', 'ID клиента')}
              {mode !== 'income' && pick('test', 'Режим', { true: 'Тестовый', false: 'Реальный' })}
            </>
          )}
          {refund && (
            <>
              {pick('status', 'Статус', { open: 'Незавершённые', all: 'Все', ...states }, 'open')}
              {pick('source', 'Источник', { web: 'Кабинет', mail: 'Почта' })}
              {pick('assignee_id', 'Ответственный', Object.fromEntries(support.admins.map((a) => [a.id, a.name])))}
              {text('payment_id', 'ID платежа')}
              <Checkbox
                checked={filters.overdue === 'true'}
                onChange={(e) => set({ overdue: e.target.checked ? 'true' : undefined })}
              >
                Без ответа ≥ 4 ч
              </Checkbox>
            </>
          )}
          {(payment || refund) && text('organization_id', 'ID команды')}
          {audit && extended && (
            <div className="support-filters audit-extra">
              {text('actor_id', 'ID исполнителя')}
              {text('customer_id', 'ID клиента')}
              {text('object_id', 'ID объекта')}
            </div>
          )}
        </div>
      )}
      {payment && !filters.start && !filters.end && !filters.q && !filters.user_id && (
        <small>За 30 календарных дней, включая сегодня, по Москве</small>
      )}
      <SupportRows data={data} busy={busy} error={error} actions={{ openUser, select, retry }} support={support} />
      <Pagination
        hideOnSinglePage
        current={page}
        pageSize={25}
        total={data?.total}
        showSizeChanger={false}
        onChange={(v) => set({ page: String(v) }, false)}
      />
      {deepPayment && <PaymentCard key={deepPayment} {...props} id={deepPayment} />}
      {deepRequest && <TicketCard key={deepRequest} {...props} id={deepRequest} />}
    </div>
  );
}
