import { SupportRows } from '../src/components/support/SupportDesk';
import { RefundForm, Timeline } from '../src/components/support/Refund';
import type { Payment, Ticket } from '../src/types/support';
import { noop } from './callbacks';

const paid = '2026-12-16T05:10:00Z';
const payment: Payment = {
  id: 'a913',
  plan_code: 'plus',
  term: 'month',
  amount_kopecks: 150000,
  refunded_kopecks: 40000,
  currency: 'RUB',
  status: 'succeeded',
  created_at: paid,
  paid_at: paid,
  provider_payment_id: 'demo-1234',
  organization_name: 'Север',
  payer_name: 'Анна Иванова',
  payer_email: 'anna@example.org',
  user_id: 'anna',
  organization: 'Север',
  purchase_model: 'team',
  seats: 3,
  applied_at: paid,
  failure_reason: '',
  check_error: '',
  is_test: false,
  refunded_at: paid,
  team_review_by: '',
  team_review_note: '',
  checks: [],
  requests: [],
  refunds: [],
};
const ticket: Ticket = {
  id: 'ticket',
  number: 1042,
  status: 'waiting_customer',
  version: 3,
  submitted_at: paid,
  full_name: payment.payer_name,
  reason: 'duplicate',
  payment,
  amount_kopecks: null,
  first_reply_at: paid,
  events: [
    {
      created_at: paid,
      action: 'clarify',
      status: 'waiting_customer',
      message: 'Уточните, пожалуйста, время второго списания.',
      amount_kopecks: null,
    },
  ],
};
const newTicket: Ticket = {
  ...ticket,
  status: 'new',
  email: payment.payer_email,
  source: 'web',
  first_reply_at: null,
  events: [],
  waiting_seconds: 1800,
};
export const SupportExample = ({ state = 'ready' }: { state?: 'ready' | 'loading' | 'empty' | 'error' | 'refunds' }) => (
  <SupportRows
    actions={{ openUser: noop, select: noop, retry: noop }}
    busy={state === 'loading'}
    error={state === 'error' ? 'Не удалось обновить список. Повторите попытку.' : ''}
    support={{ user_id: 'admin', admins: [], payments: true, refunds: true, telegram: false, view: true, new: 0 }}
    data={
      state === 'loading' || state === 'error'
        ? undefined
        : {
            items: state === 'empty' ? [] : state === 'refunds' ? [newTicket] : [payment],
            total: state === 'empty' ? 0 : 1,
            page: 1,
            page_size: 25,
            totals:
              state === 'empty' || state === 'refunds'
                ? []
                : [
                    {
                      count: 1,
                      currency: 'RUB',
                      amount_kopecks: 150000,
                      refunded_kopecks: 40000,
                      net_kopecks: 110000,
                    },
                  ],
          }
    }
  />
);
export const RefundExample = () => (
  <div style={{ width: 360, maxWidth: '100%' }}>
    <RefundForm payment={payment} name={payment.payer_name} email={payment.payer_email} onSaved={noop} />
  </div>
);
export const ReplyExample = () => <Timeline ticket={ticket} />;
