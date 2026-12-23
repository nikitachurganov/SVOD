import { Button as UiButton } from '@/components/ui/button';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { BellOutlined } from '../../shared/ui/materialIcons';
import { useRegisterAuxiliaryPanelCloser } from '../../shared/context/appShellPanels.context';
import { useOrganization } from '../../shared/hooks/organization.hooks';
import { getMyInvitations } from '../../shared/api/organizations.api';
import { getNotifications } from '../../shared/api/notifications.api';
import { NotificationsPanelContent } from '../organization/NotificationsPanel';

interface Props {
  icon?: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  closeProfile: () => void;
}

export const HeaderNotifications = ({
  open,
  onOpenChange,
  closeProfile,
  icon,
}: Props) => {
  const location = useLocation();
  const { refreshOrganizations } = useOrganization();
  const [pendingCount, setPendingCount] = useState(0);

  const refreshCount = useCallback(async () => {
    try {
      const [invitations, notifications] = await Promise.all([
        getMyInvitations(),
        getNotifications(1),
      ]);
      setPendingCount(invitations.length + notifications.unread_count);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getMyInvitations(), getNotifications(1)])
      .then(([invitations, notifications]) => {
        if (!cancelled) setPendingCount(invitations.length + notifications.unread_count);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [location.pathname]);

  useRegisterAuxiliaryPanelCloser(() => onOpenChange(false));

  const handleOpenChange = (nextOpen: boolean) => {
    onOpenChange(nextOpen);
    if (nextOpen) void refreshCount();
  };

  const label =
    pendingCount > 0
      ? `Уведомления, приглашений: ${pendingCount}`
      : 'Уведомления';

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <span className="app-header-notifications-wrap">
        <PopoverTrigger asChild>
          <UiButton variant="ghost" size="sm"
            type="button"
            className={`app-header__action-btn${open ? ' app-header__action-btn--active' : ''}`}
            aria-label={label}
            onClick={closeProfile}
          >
            {icon ?? <BellOutlined style={{ fontSize: 'var(--text-base)' }} />}
          </UiButton>
        </PopoverTrigger>
        {pendingCount > 0 ? (
          <span className="app-header-notifications-badge" aria-hidden>
            {pendingCount > 99 ? '99+' : pendingCount}
          </span>
        ) : null}
      </span>
      <PopoverContent align="end" className="w-auto bg-transparent p-0 shadow-none ring-0">
        <div className="app-header-notifications-popover-content">
          {/* Scrolling lives on this inner box, not the rounded/shadowed outer one —
              otherwise the native scrollbar renders as a straight bar cutting across
              the rounded corners. The outer box's overflow:hidden clips it cleanly. */}
          <div className="app-header-notifications-popover-scroll">
            <NotificationsPanelContent
              open={open}
              onAccepted={() => void refreshOrganizations()}
              onInvitationsChanged={() => void refreshCount()}
              onNotificationsChanged={() => void refreshCount()}
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};
