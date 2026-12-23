import { useEffect, useState } from 'react';
import { Input as TextInput } from '@/components/ui/input';
import { Tag } from '@/components/ui/tag';
import { LoadingBlock } from '@/shared/ui/Loading';
import { PageControls } from '@/shared/ui/PageControls';
import { Form } from '@/components/ui/fields/form';
import { Input } from '@/components/ui/fields/text';
import { Select } from '@/components/ui/fields/select';
import { isAxiosError } from 'axios';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { AppModal as Modal } from '@/shared/ui/AppModal';
import { LEGAL } from '@/shared/config/legal';
import { useAuth } from '@/shared/hooks/auth.hooks';
import { adminAction, adminErrorText } from '@/shared/api/admin.api';
import { myRefund, myRefunds, replyToRefund, requestRefund } from '@/shared/api/billing.api';
import type { Receipt, RefundAvailability, RefundBrief, Ticket } from '@/types/support';
import { options, product, reasons, rub, stamp, states } from './labels';
import './support.css';

export function SupportContact() {
  const h = Number(
    new Intl.DateTimeFormat('ru', { timeZone: 'Europe/Moscow', hour: 'numeric', hourCycle: 'h23' }).format(
      new Date(),
    ),
  );
  return (
    <div className="support-note">
      Поддержка работает ежедневно с 01:00 до 17:00 по Москве. Обычно отвечаем в течение 3–4 рабочих часов.
      Написать нам можно в любое время. {h < 1 || h >= 17 ? 'Вернёмся в 01:00 мск. ' : ''}
      <Button type="link" size="small" href={`mailto:${LEGAL.email}`} className="select-text no-underline">
        {LEGAL.email}
      </Button>
    </div>
  );
}

export function ReceiptInfo({ p }: { p: Receipt }) {
  return (
    <div className="support-card">
      <strong>{product(p)}</strong>
      {p.organization_name && <div>{p.organization_name}</div>}
      <div>{stamp(p.paid_at ?? p.created_at)}</div>
      <div>Операция {p.provider_payment_id ?? p.id}</div>
      <div>
        Оплачено {rub(p.amount_kopecks, p.currency)} · Возвращено {rub(p.refunded_kopecks, p.currency)}
      </div>
    </div>
  );
}

const eventLabels: Record<string, string> = {
  web: 'Заявка из кабинета',
  mail: 'Письмо клиента',
  customer: 'Ответ клиента',
  mail_reply: 'Письмо клиента',
  claim: 'Взял в работу',
  assign: 'Назначение',
  note: 'Внутренняя заметка',
  clarify: 'Уточнение',
  reply: 'Ответ поддержки',
  approve: 'Одобрение',
  reject: 'Отказ',
  link: 'Привязка операции',
  verification: 'Сверка',
  reconcile: 'Проверка',
  reopen: 'Повторное рассмотрение',
};
export function Timeline({ ticket: t, staff = false }: { ticket: Ticket; staff?: boolean }) {
  return (
    <section className="support-stack" aria-label="История обращения">
      {t.events?.map((e, i) => (
        <div className={'support-event ' + (staff && !e.public ? 'support-private' : '')} key={i}>
          <small>
            {stamp(e.created_at)} · {eventLabels[e.action] ?? e.action} · {states[e.status]}{' '}
            {staff && e.actor_id ? ' · ' + e.actor_id : ''}
          </small>
          {e.amount_kopecks && <div>{rub(e.amount_kopecks, t.payment.currency)}</div>}
          {e.message && <div style={{ whiteSpace: 'pre-wrap' }}>{e.message}</div>}
        </div>
      ))}
    </section>
  );
}

interface Draft {
  full_name: string;
  reason: string;
  comment?: string;
  submitted_at?: string;
}
export function RefundForm({
  payment: p,
  name,
  email,
  mail = false,
  onSaved,
}: {
  payment: Receipt;
  name: string;
  email: string;
  mail?: boolean;
  onSaved: (r: RefundBrief) => void;
}) {
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [form] = Form.useForm<Draft>();
  const reason = Form.useWatch('reason', form);
  async function send(draft: Draft) {
    setBusy(true);
    setError('');
    try {
      const values = { ...draft, key, comment: draft.comment ?? '' };
      onSaved(
        mail
          ? await adminAction('refund-requests', {
              ...values,
              payment_id: p.id,
              submitted_at: new Date(draft.submitted_at!).toISOString(),
            })
          : await requestRefund(p.id, values),
      );
    } catch (err) {
      if (!mail && isAxiosError(err) && (!err.response || err.response.status === 409)) {
        const list = await myRefunds(1, p.id).catch(() => null);
        const active = list?.items.find((t) => !['rejected', 'completed'].includes(t.status));
        if (active) {
          onSaved(active);
          return;
        }
      }
      setError(adminErrorText(err, 'Не удалось подтвердить отправку. Проверьте данные и повторите.'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="support-stack">
      <ReceiptInfo p={p} />
      <Form
        layout="vertical"
        form={form}
        onFinish={send}
        initialValues={{ full_name: name }}
        disabled={busy}
        onValuesChange={() => setKey(crypto.randomUUID())}
      >
        <Form.Item
          name="full_name"
          label="ФИО"
          rules={[{ required: true, whitespace: true, message: 'Укажите ФИО' }]}
        >
          <TextInput disabled={busy} maxLength={255} />
        </Form.Item>
        <Form.Item label="Почта аккаунта">
          <TextInput disabled={busy} value={email} readOnly />
        </Form.Item>
        {mail && (
          <Form.Item name="submitted_at" label="Письмо получено по местному времени" rules={[{ required: true }]}>
            <TextInput disabled={busy} type="datetime-local" />
          </Form.Item>
        )}
        <Form.Item
          name="reason"
          label="Причина возврата"
          rules={[{ required: true, message: 'Выберите причину' }]}
        >
          <Select placeholder="Выберите причину" options={options(reasons)} />
        </Form.Item>
        <Form.Item
          name="comment"
          label="Комментарий"
          rules={[{ required: reason === 'other', whitespace: true, message: 'Опишите причину' }]}
        >
          <Input.TextArea rows={3} showCount maxLength={1000} />
        </Form.Item>
        <div className="support-stack">
          <div>
            Не указывайте данные карты и коды из SMS. Мы проверим платёж и сообщим решение и сумму возврата.
            Отправка запроса не отключает тариф.
          </div>
          <a href="/legal#refund" target="_blank" rel="noreferrer">
            Условия возврата
          </a>
          {!mail && <SupportContact />}
          {error && <div role="alert">{error}</div>}
          <Button htmlType="submit" type="primary" loading={busy}>
            {mail ? 'Зарегистрировать письмо' : 'Отправить запрос'}
          </Button>
        </div>
      </Form>
    </div>
  );
}

function MyTicket({ id, accepted, changed }: { id: string; accepted: boolean; changed: () => void }) {
  const [ticket, setTicket] = useState<Ticket>();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [rev, reload] = useState(0);
  const [key, setKey] = useState(() => crypto.randomUUID());
  useEffect(() => {
    let alive = true;
    const load = () =>
      myRefund(id)
        .then((r) => {
          if (alive) {
            setTicket(r);
            setError('');
          }
        })
        .catch(() => {
          if (alive) setError('Не удалось получить ответ');
        });
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 30000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [id, rev]);
  async function send() {
    if (!ticket || !message.trim()) return;
    setBusy(true);
    try {
      await replyToRefund(id, { key, version: ticket.version, message });
      setMessage('');
      setKey(crypto.randomUUID());
      reload((n) => n + 1);
      changed();
    } catch (e) {
      setError(adminErrorText(e, 'Не удалось отправить. Повторите попытку.'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="support-stack">
      {error && <div role="alert">{error}</div>}
      {ticket ? (
        <>
          {accepted && (
            <div role="status">Заявка №В-{ticket.number} принята. Ответ появится здесь и придёт на почту.</div>
          )}
          <div>
            <Tag>{states[ticket.status]}</Tag>
            {stamp(ticket.submitted_at)} · {reasons[ticket.reason]}
          </div>
          <ReceiptInfo p={ticket.payment} />
          <Timeline ticket={ticket} />
          {ticket.status === 'waiting_customer' && (
            <>
              <Input.TextArea
                aria-label="Ответ поддержке"
                value={message}
                maxLength={1000}
                rows={4}
                onChange={(e) => {
                  setMessage(e.target.value);
                  setKey(crypto.randomUUID());
                }}
              />
              <Button type="primary" disabled={!message.trim()} loading={busy} onClick={send}>
                Ответить
              </Button>
            </>
          )}
        </>
      ) : (
        !error && <LoadingBlock />
      )}
      <Button onClick={() => reload((v) => v + 1)}>Обновить</Button>
      <SupportContact />
    </div>
  );
}

function TicketButton({ ticket }: { ticket: RefundBrief }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="link" size="small" onClick={() => setOpen(true)}>
        №В-{ticket.number} · {states[ticket.status]}
      </Button>
      {open && (
        <Modal open footer={null} title={'Заявка №В-' + ticket.number} onCancel={() => setOpen(false)}>
          <MyTicket id={ticket.id} accepted={false} changed={refreshRefunds} />
        </Modal>
      )}
    </>
  );
}
function refreshRefunds() {
  window.dispatchEvent(new Event('support-refunds'));
}

export function RefundButton({ payment: p }: { payment: Receipt & RefundAvailability }) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<RefundBrief>();
  const { profile, user } = useAuth();
  const current = saved ?? p.refund_request;
  const name = [profile?.lastName, profile?.firstName, profile?.middleName].filter(Boolean).join(' ');
  return (
    <div className="support-stack">
      {current && <TicketButton ticket={current} />}
      {(p.refund_restriction === 'ownership' || p.refund_restriction === 'rejected') && (
        <a href={'mailto:' + LEGAL.email}>Написать в поддержку</a>
      )}
      {p.can_request_refund && !saved && (
        <Button size="small" onClick={() => setOpen(true)}>
          Запросить возврат
        </Button>
      )}
      {open && (
        <Modal
          open
          title={saved ? 'Заявка №В-' + saved.number : 'Запросить возврат'}
          footer={null}
          onCancel={() => {
            setOpen(false);
            if (saved) {
              setSaved(undefined);
              refreshRefunds();
            }
          }}
        >
          {saved ? (
            <MyTicket id={saved.id} accepted changed={refreshRefunds} />
          ) : (
            <RefundForm payment={p} name={name} email={profile?.email ?? user?.email ?? ''} onSaved={setSaved} />
          )}
        </Modal>
      )}
    </div>
  );
}

export function MyRefunds() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Awaited<ReturnType<typeof myRefunds>>>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    const load = () =>
      myRefunds(page)
        .then((d) => {
          if (active) {
            setData(d);
            setFailed(false);
          }
        })
        .catch(() => {
          if (active) setFailed(true);
        });
    void load();
    window.addEventListener('support-refunds', load);
    window.addEventListener('focus', load);
    return () => {
      active = false;
      window.removeEventListener('support-refunds', load);
      window.removeEventListener('focus', load);
    };
  }, [page]);
  if (failed)
    return (
      <div role="alert">
        Не удалось загрузить обращения. <Button onClick={refreshRefunds}>Повторить</Button>
      </div>
    );
  if (!data?.total) return null;
  return (
    <section className="support-stack">
      <h3>Мои обращения о возврате</h3>
      {data.items.map((t) => (
        <div key={t.id} className="support-row">
          <TicketButton ticket={t} />
          {product(t.payment)} · {stamp(t.submitted_at)}
        </div>
      ))}
      <PageControls
        current={page}
        total={data.total}
        pageSize={25}
        hideOnSinglePage
        onChange={setPage}
      />
    </section>
  );
}
