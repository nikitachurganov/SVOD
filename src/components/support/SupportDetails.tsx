import { useEffect, useState } from 'react';
import { Tag } from '@/components/ui/tag';
import { statusTone } from '@/shared/ui/statusTone';
import { LoadingBlock } from '@/shared/ui/Loading';
import { OptionsSelect } from '@/shared/ui/OptionsSelect';
import { Input as TextInput } from '@/components/ui/input';
import { Input } from '@/components/ui/fields/text';
import { toast } from 'sonner';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { AppModal as Modal } from '@/shared/ui/AppModal';
import { adminAction, adminErrorText, paymentDetail, refundDetail } from '@/shared/api/admin.api';
import type { Payment, Ticket, Support } from '@/types/support';
import { paymentStates, reasons, rub, stamp, states } from './labels';
import { ReceiptInfo, RefundForm, Timeline } from './Refund';

const failures: Record<string, string> = {
  no_account: 'Аккаунт удалён',
  ownership_review: 'Уточните владельца покупки',
  grant_failed: 'Ошибка выдачи покупки',
  partial_before_grant: 'Часть суммы вернули до выдачи',
  refunded_before_grant: 'Полный возврат до выдачи',
};
export function Grant({ p }: { p: Payment }) {
  if (p.status !== 'succeeded') return <Tag>Не применимо</Tag>;
  return p.applied_at ? (
    <Tag tone={statusTone("success")}>Начислено</Tag>
  ) : (
    <Tag tone={statusTone("warning")}>
      Не начислено · {failures[p.failure_reason] || p.failure_reason || 'причина неизвестна'}
    </Tag>
  );
}

type Props = {
  id: string;
  support: Support;
  close: () => void;
  changed: () => void;
  openUser: (id: string) => void;
  select: (kind: 'payment' | 'request', id: string) => void;
};
export function PaymentCard({ id, close, changed, openUser, select }: Props) {
  const [p, set] = useState<Payment>();
  const [error, setError] = useState('');
  const [mail, showMail] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    paymentDetail(id)
      .then((r) => {
        if (active) set(r);
      })
      .catch(() => setError('Не удалось загрузить платёж'));
    return () => {
      active = false;
    };
  }, [id]);
  async function send(action: string) {
    setBusy(true);
    setError('');
    try {
      const row = await adminAction<Payment>('payments/' + id + '/' + action, { reason: note });
      set(row);
      changed();
      if (row.check_error) setError('Ошибка сверки · ' + row.check_error);
    } catch (e) {
      setError(adminErrorText(e, 'Не удалось сохранить результат'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open onCancel={close} title="Карточка платежа" width={780} footer={null}>
      <div className="support-stack">
        {error && <div role="alert">{error}</div>}
        {p ? (
          <>
            <div className="support-row">
              <Tag>{paymentStates[p.status]}</Tag>
              <Grant p={p} />
              {p.is_test && <Tag>Тест</Tag>}
            </div>
            <ReceiptInfo p={{ ...p, organization_name: p.organization }} />
            <div>
              Платёж {p.id} · {p.currency} · Количество {p.seats}
            </div>
            <div>
              {p.user_id ? (
                <Button type="link" onClick={() => openUser(p.user_id!)}>
                  {p.payer_name || 'Плательщик'}
                </Button>
              ) : (
                'Аккаунт удалён'
              )}{' '}
              {p.payer_email}
            </div>
            {p.organization_id && (
              <a href={'/admin?tab=payments&mode=all&organization_id=' + p.organization_id}>
                Платежи команды · {p.organization || p.organization_id}
              </a>
            )}
            <div>
              Создан {stamp(p.created_at)}
              <br />
              Оплачен {stamp(p.paid_at)}
              <br />
              Начислено {stamp(p.applied_at)}
              <br />
              Последний возврат {stamp(p.refunded_at)}
            </div>
            <strong>Остаток {rub(p.amount_kopecks - p.refunded_kopecks, p.currency)}</strong>
            {(p.check_error || p.failure_reason) && <div role="alert">{p.check_error || p.failure_reason}</div>}
            <div className="support-row">
              <Button loading={busy} disabled={!p.provider_payment_id} onClick={() => send('reconcile')}>
                Проверить в ЮKassa
              </Button>
              {p.user_id && !p.is_test && p.status === 'succeeded' && p.amount_kopecks > p.refunded_kopecks && (
                <Button onClick={() => showMail(!mail)}>{mail ? 'Свернуть' : 'Зарегистрировать письмо'}</Button>
              )}
            </div>
            {mail && (
              <RefundForm
                payment={{ ...p, organization_name: p.organization }}
                name={p.payer_name}
                email={p.account_email ?? p.payer_email}
                mail
                onSaved={(r) => {
                  changed();
                  select('request', r.id);
                }}
              />
            )}
            {p.requests.map((t) => (
              <Button key={t.id} onClick={() => select('request', t.id)}>
                №В-{t.number} · {states[t.status]}
              </Button>
            ))}
            {p.refunds.map((r) => (
              <div key={r.provider_id}>
                Возврат {r.provider_id} · {rub(r.amount_kopecks, p.currency)} · {r.status} · {stamp(r.checked_at)}
              </div>
            ))}
            {p.purchase_model === 'team' && p.refunded_kopecks > 0 && (
              <div className="support-card support-stack">
                <strong>Проверка баланса команды</strong>
                {p.team_review_by ? (
                  <div>
                    {p.team_review_note} · {p.team_review_by}
                  </div>
                ) : (
                  <>
                    Баланс не изменён автоматически.
                    <Input.TextArea
                      aria-label="Итог проверки"
                      maxLength={300}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                    <Button loading={busy} disabled={!note.trim()} onClick={() => send('team-review')}>
                      Записать итог проверки
                    </Button>
                  </>
                )}
              </div>
            )}
            {p.checks.length > 0 && (
              <details>
                <summary>История сверок</summary>
                {p.checks.map((c) => (
                  <p key={c.id}>
                    {stamp(c.created_at)} · {c.channel} · {c.result}
                  </p>
                ))}
              </details>
            )}
          </>
        ) : (
          !error && <LoadingBlock />
        )}
      </div>
    </Modal>
  );
}

const labels: Record<string, string> = {
  claim: 'Взять в работу',
  reply: 'Ответить',
  clarify: 'Запросить уточнение',
  approve: 'Одобрить сумму',
  reject: 'Отказать',
  note: 'Внутренняя заметка',
  assign: 'Передать',
  mail_reply: 'Зарегистрировать ответ по почте',
  link: 'Привязать возврат ЮKassa',
  reconcile: 'Повторить сверку',
  reopen: 'Вернуть в работу',
};
export function TicketCard({ id, support, close, changed, openUser, select }: Props) {
  const [ticket, setTicket] = useState<Ticket>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [action, choose] = useState('');
  const [message, setMessage] = useState('');
  const [amount, setAmount] = useState('');
  const [refund, setRefund] = useState('');
  const [assignee, assign] = useState<string>();
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [rev, load] = useState(0);
  useEffect(() => {
    let active = true;
    refundDetail(id)
      .then((r) => {
        if (active) setTicket(r);
      })
      .catch(() => setError('Не удалось загрузить обращение'));
    return () => {
      active = false;
    };
  }, [id, rev]);
  const t = ticket;
  const mine = t?.assignee_id === support.user_id;
  const complete = t && ['completed', 'rejected'].includes(t.status);
  const choices =
    !t || complete
      ? []
      : t.status === 'new'
        ? ['claim']
        : [
            'note',
            'assign',
            ...(!mine
              ? []
              : t.status === 'working'
                ? ['reply', 'clarify', 'approve', 'reject']
                : t.status === 'waiting_customer'
                  ? ['mail_reply']
                  : t.status === 'approved'
                    ? ['link']
                    : t.status === 'review'
                      ? ['reconcile', 'link', 'reopen']
                      : ['reconcile']),
          ];
  const textRequired =
    ['reply', 'clarify', 'approve', 'reject', 'note', 'mail_reply', 'reopen'].includes(action) ||
    (action === 'link' && t?.status === 'review');
  const kopecks = /^\d+([.,]\d{1,2})?$/.test(amount) ? Math.round(Number(amount.replace(',', '.')) * 100) : 0;
  function reset(a: string) {
    choose(a);
    setMessage('');
    setError('');
    setAmount('');
    setRefund('');
    assign(undefined);
    setKey(crypto.randomUUID());
  }
  async function send() {
    if (!t) return;
    setBusy(true);
    try {
      await adminAction('refund-requests/' + id + '/actions', {
        key,
        version: t.version,
        action,
        message,
        assignee_id: assignee,
        amount_kopecks: action === 'approve' ? kopecks : undefined,
        refund_id: refund || undefined,
      });
      toast.success('Действие записано');
      reset('');
      load((n) => n + 1);
      changed();
    } catch (e) {
      setError(adminErrorText(e, 'Не удалось выполнить действие. Проверьте статус и повторите.'));
      load((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal open onCancel={close} width={920} title={'Возврат ' + (t ? '№В-' + t.number : '')} footer={null}>
      {error && <div role="alert">{error}</div>}
      {t ? (
        <div className="support-columns">
          <section className="support-stack">
            <div>
              <Tag>{states[t.status]}</Tag>
              {stamp(t.submitted_at)}
            </div>
            <strong>{t.full_name}</strong>
            {t.email}
            {t.customer_id && <Button onClick={() => openUser(t.customer_id!)}>Карточка клиента</Button>}
            <ReceiptInfo p={t.payment} />
            <div>
              {reasons[t.reason]} · {t.source === 'web' ? 'Из кабинета' : 'По почте'}
            </div>
            {support.payments && <Button onClick={() => select('payment', t.payment.id)}>Открыть платёж</Button>}
            <div>Ответственный · {support.admins.find((a) => a.id === t.assignee_id)?.name ?? 'Не назначен'}</div>
            {t.amount_kopecks && <strong>Одобрено {rub(t.amount_kopecks, t.payment.currency)}</strong>}
            {t.refund_id && <div>Возврат ЮKassa {t.refund_id}</div>}
          </section>
          <section className="support-stack">
            <Timeline ticket={t} staff />
            {!complete && (
              <>
                {t.status === 'approved' && (
                  <div className="support-note">
                    Проведите возврат вручную в ЮKassa и укажите ID операции. СВОД проверит сумму и статус.
                  </div>
                )}
                <div className="support-row">
                  {choices.map((a) => (
                    <Button
                      disabled={busy}
                      key={a}
                      type={a === action ? 'primary' : 'default'}
                      size="small"
                      onClick={() => reset(a)}
                    >
                      {labels[a]}
                    </Button>
                  ))}
                </div>
                {choices.includes(action) && (
                  <div className="support-card support-stack" onChange={() => setKey(crypto.randomUUID())}>
                    <strong>{labels[action]}</strong>
                    {action === 'assign' && (
                      <OptionsSelect
                        aria-label="Ответственный"
                        placeholder="Ответственный"
                        value={assignee}
                        options={support.admins.map((a) => ({ value: a.id, label: a.name }))}
                        onChange={assign}
                      />
                    )}
                    {action === 'approve' && (
                      <label>
                        Сумма от 0,01 до{' '}
                        {rub(t.payment.amount_kopecks - t.payment.refunded_kopecks, t.payment.currency)}
                        <TextInput inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
                      </label>
                    )}
                    {action === 'link' && (
                      <label>
                        ID возврата ЮKassa
                        <TextInput value={refund} maxLength={64} onChange={(e) => setRefund(e.target.value)} />
                      </label>
                    )}
                    {textRequired && (
                      <label>
                        {action === 'note'
                          ? 'Внутренняя заметка · видят только сотрудники'
                          : action === 'mail_reply'
                            ? 'Текст ответа клиента'
                            : action === 'reopen' || action === 'link'
                              ? 'Обоснование проверки'
                              : action === 'approve'
                                ? 'Ответ клиенту с обоснованием и расчётом суммы'
                                : 'Ответ клиенту'}
                        <Input.TextArea
                          rows={4}
                          maxLength={1000}
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                        />
                      </label>
                    )}
                    <Button
                      type="primary"
                      danger={action === 'reject'}
                      loading={busy}
                      disabled={
                        (textRequired && !message.trim()) ||
                        (action === 'approve' &&
                          (!kopecks || kopecks > t.payment.amount_kopecks - t.payment.refunded_kopecks)) ||
                        (action === 'assign' && !assignee) ||
                        (action === 'link' && !refund.trim())
                      }
                      onClick={send}
                    >
                      Подтвердить
                    </Button>
                  </div>
                )}
              </>
            )}
            <Button onClick={() => load((n) => n + 1)}>Обновить статус</Button>
          </section>
        </div>
      ) : (
        !error && <LoadingBlock />
      )}
    </Modal>
  );
}
