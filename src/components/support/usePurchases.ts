import { useEffect, useState } from 'react';
import { listPayments, listTeamPayments } from '@/shared/api/billing.api';
import type { PaymentInfo, TeamPaymentInfo } from '@/types/billing';

export function usePurchases<T extends PaymentInfo | TeamPaymentInfo>(
  organizationId: string | undefined,
  reloadKey = 0,
) {
  const [cursor, setCursor] = useState({ organizationId, reloadKey, page: 1 });
  const page = cursor.organizationId === organizationId && cursor.reloadKey === reloadKey ? cursor.page : 1;
  const [rev, update] = useState(0);
  const [error, setError] = useState(false);
  const [data, setData] = useState<{ team?: string; items: T[]; more: boolean; page: number }>();
  useEffect(() => {
    const refresh = () => {
      setCursor({ organizationId, reloadKey, page: 1 });
      update((n) => n + 1);
    };
    window.addEventListener('support-refunds', refresh);
    return () => window.removeEventListener('support-refunds', refresh);
  }, [organizationId, reloadKey]);
  useEffect(() => {
    let active = true;
    const load = organizationId ? listTeamPayments(organizationId, page) : listPayments(page);
    load
      .then((rows) => {
        if (active) {
          setError(false);
          setData((prev) => ({
            team: organizationId,
            items: [...(page === 1 ? [] : (prev?.items.slice(0, (page - 1) * 20) ?? [])), ...(rows as T[])],
            page,
            more: rows.length === 20,
          }));
        }
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [organizationId, page, rev, reloadKey]);
  return {
    items: data?.team === organizationId ? data?.items : undefined,
    error,
    more: data?.more,
    loading: data?.page !== page,
    load: () => {
      if (error) {
        setError(false);
        update((n) => n + 1);
      } else setCursor({ organizationId, reloadKey, page: page + 1 });
    },
  };
}
