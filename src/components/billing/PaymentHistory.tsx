import { AccountSkeleton } from '@/shared/ui/skeletons/AccountSkeleton';
import {RefundButton} from '../support/Refund'
import {usePurchases} from '../support/usePurchases'
import {AppButton} from '@/shared/ui/AppButton'
import { Tag } from '@/components/ui/tag';
import { statusTone } from '@/shared/ui/statusTone';
import { Table } from '@/components/ui/DataTable';
import type { ColumnsType } from '@/components/ui/DataTable';
import type { PaymentInfo } from '../../types/billing';
import { formatDay, formatPrice } from './billingFormat';
import { describePayment, describeRefund } from './billingText';
import './billing.css';

const STATUS: Record<string, { label: string; color: string }> = {
  pending: { label: 'Ждёт оплаты', color: 'gold' },
  succeeded: { label: 'Оплачен', color: 'success' },
  canceled: { label: 'Не оплачен', color: 'default' },
  mismatch: { label: 'На проверке', color: 'error' },
};

const columns: ColumnsType<PaymentInfo> = [
  {
    title: 'Дата',
    key: 'date',
    render: (_, row) => formatDay(row.paid_at ?? row.created_at),
  },
  {
    title: 'За что',
    key: 'term',
    render: (_, row) => {
      const { title, detail } = describePayment(row);
      return (
        <>
          <div>{title}</div>
          {detail ? <div className="billing-note billing-note--tight">{detail}</div> : null}
        </>
      );
    },
  },
  {
    title: 'Сумма',
    dataIndex: 'amount_kopecks',
    key: 'amount',
    render: (value: number) => formatPrice(value),
  },
  {
    title: 'Статус',
    key: 'status',
    render: (_, row) => {
      const state = STATUS[row.status] ?? { label: row.status, color: 'default' };
      const refund = describeRefund(row);
      return (
        <>
          <Tag tone={statusTone(state.color)}>{state.label}</Tag>
          {row.is_test ? <Tag>Тест</Tag> : null}
          {refund ? (
            <div className="billing-note billing-note--tight" style={{ minWidth: 200, maxWidth: 260 }}>
              {refund}
            </div>
          ) : null}
        </>
      );
    },
  },
  { title: 'Возврат', key:'request', render:(_,row)=><RefundButton payment={row}/> },
];

/** The person's payments; nothing is drawn while there are none */
export const PaymentHistory = ({ reloadKey }: { reloadKey: number }) => {
  const {items:payments,error,load,more,loading}=usePurchases<PaymentInfo>(undefined,reloadKey)
  if (!payments && !error) return <AccountSkeleton section="purchases" />;
  if (payments?.length === 0) return null;

  return (
    <>
      <h3 className="profile-page__section-title" style={{ marginTop: 'var(--space-24px)' }}>
        Платежи
      </h3>
      <Table<PaymentInfo>
        rowKey="id"
        columns={columns}
        dataSource={payments}
        pagination={false}
        size="small"
        scroll={{ x: 'max-content' }}
      />
      {error?<div role="alert">Не удалось загрузить покупки. <AppButton onClick={load}>Повторить</AppButton></div>:more&&<AppButton onClick={load} loading={loading}>Показать ещё</AppButton>}
    </>
  );
};
