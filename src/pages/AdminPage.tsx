import { isAxiosError } from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { useSearchParams } from 'react-router-dom';
import { AdminRequestsTab } from '../components/admin/AdminRequestsTab';
import { AdminStatsTab } from '../components/admin/AdminStatsTab';
import { AdminUserDrawer } from '../components/admin/AdminUserDrawer';
import { AdminUsersTab } from '../components/admin/AdminUsersTab';
import type { Support } from '@/types/support';
import { SupportDesk } from '@/components/support/SupportDesk';
import { supportInfo, listPlanRequests } from '../shared/api/admin.api';
import { PageTabs } from '../shared/ui/PageTabs';
import './AdminPage.css';

type AdminTabKey = 'users' | 'requests' | 'stats' | 'payments' | 'refunds' | 'audit' | 'deliveries' | 'telegram';

const TAB_LABELS: Record<AdminTabKey, string> = {
  users: 'Пользователи',
  requests: 'Заявки на тариф',
  stats: 'Сводка',
  payments: 'Платежи',
  refunds: 'Возвраты',
  audit: 'Журнал действий',
  deliveries: 'Доставка',
  telegram: 'Telegram',
};

const TAB_KEYS = Object.keys(TAB_LABELS) as AdminTabKey[];

const isTab = (value: string | null): value is AdminTabKey =>
  value !== null && (TAB_KEYS as string[]).includes(value);

export const AdminPage = () => {
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const activeTab: AdminTabKey = isTab(requested) ? requested : 'users';

  const [support, setSupport] = useState<Support>();
  const [openUserId, setOpenUserId] = useState<string | null>(() =>
    activeTab === 'users' ? params.get('user_id') : null,
  );
  const keys = TAB_KEYS.filter(
    (key) =>
      ['users', 'requests', 'stats'].includes(key) ||
      (support && (key === 'payments' ? support.payments : key === 'telegram' ? support.telegram : true)),
  );
  const [pending, setPending] = useState(0);
  // Bumped when something is saved, so every list behind it loads again
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    listPlanRequests({ status: 'pending', page: 1, page_size: 1 })
      .then((page) => {
        if (!cancelled) setPending(page.total);
      })
      .catch(() => {
        // The badge is a convenience: the tab itself explains a failure
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  useEffect(() => {
    let active = true;
    const load = () => {
      if (!document.hidden)
        supportInfo()
          .then((s) => {
            if (active) setSupport(s);
          })
          .catch((e) => {
            if (active && isAxiosError(e) && [401, 403].includes(e.response?.status ?? 0)) setSupport(undefined);
          });
    };
    load();
    const timer = setInterval(load, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [refreshKey]);

  const changed = useCallback(() => setRefreshKey((key) => key + 1), []);

  return (
    <div className={`registry-page registry-page--wide${activeTab === 'users' ? ' registry-page--fill' : ''}`}>
      <div className="registry-page__header">
        <div className="registry-page__title-row">
          <h1 className="registry-page__title">Администрирование</h1>
        </div>
        <PageTabs<AdminTabKey>
          underlined
          aria-label="Разделы администрирования"
          value={activeTab}
          onChange={(key) => setParams(key === 'users' ? {} : { tab: key }, { replace: true })}
          tabs={keys.map((key) => ({
            key,
            label: TAB_LABELS[key],
            count: key === 'requests' ? pending : key === 'refunds' ? support?.new : undefined,
          }))}
          renderClassicLabel={(tab) =>
            tab.count ? (
              <span className="inline-flex items-center gap-1">
                {tab.label}
                <Badge variant="destructive">{tab.count > 99 ? '99+' : tab.count}</Badge>
              </span>
            ) : (
              tab.label
            )
          }
        />
      </div>

      <div className="registry-page__content">
        {activeTab === 'users' ? (
          <AdminUsersTab onOpenUser={setOpenUserId} refreshKey={refreshKey} />
        ) : activeTab === 'requests' ? (
          <AdminRequestsTab
            support={support}
            requestId={params.get('request_id') ?? undefined}
            onOpenUser={setOpenUserId}
            onDecided={changed}
            refreshKey={refreshKey}
          />
        ) : activeTab === 'stats' ? (
          <AdminStatsTab refreshKey={refreshKey} />
        ) : support && keys.includes(activeTab) ? (
          <SupportDesk
            key={activeTab}
            tab={activeTab}
            support={support}
            openUser={setOpenUserId}
            changed={changed}
          />
        ) : (
          <p>Проверяем доступ к разделу. Если раздел не появился, обратитесь к администратору.</p>
        )}
      </div>

      <AdminUserDrawer
        key={openUserId}
        support={support}
        userId={openUserId}
        onClose={() => setOpenUserId(null)}
        onChanged={changed}
      />
    </div>
  );
};
