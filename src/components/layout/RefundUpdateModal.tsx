import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ReceiptText } from 'lucide-react';
import { getPlans } from '@/shared/api/billing.api';
import { AppModal } from '@/shared/ui/AppModal';
import { useTour } from '../tour/useTour';

export function RefundUpdateModal({ userId, blocked }: { userId: string; blocked: boolean }) {
  const { step } = useTour();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (blocked || step) return;
    const key = 'svod.release-announcement-seen:refund-2026-12-16:' + userId;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        if (localStorage.getItem(key)) return;
        const plans = await getPlans();
        if (
          !active ||
          !plans.refunds_enabled ||
          localStorage.getItem(key) ||
          document.querySelector('[role="dialog"]')
        )
          return;
        localStorage.setItem(key, '1');
        setOpen(true);
      } catch {
        return;
      }
    }, 800);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [userId, blocked, step]);
  return (
    <AppModal open={open} title="Возврат из истории покупок" onCancel={() => setOpen(false)} footer={null}>
      <ReceiptText size={42} aria-hidden="true" />
      <p>
        Откройте платёж и нажмите «Запросить возврат». Для командных покупок история находится в настройках тарифа
        команды.
      </p>
      <p>В профиле вы увидите номер заявки, решение и сумму возврата. Ответ поддержки также придёт на почту.</p>
      <Link to="/profile?tab=subscription" onClick={() => setOpen(false)}>
        Перейти к подписке
      </Link>
    </AppModal>
  );
}
