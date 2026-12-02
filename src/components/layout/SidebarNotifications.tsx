import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useRegisterAuxiliaryPanelCloser } from '../../shared/context/appShellPanels.context';
import { useOrganization } from '../../shared/hooks/organization.hooks';
import { getMyInvitations } from '../../shared/api/organizations.api';
import { getNotifications } from '../../shared/api/notifications.api';
import { NotificationsPanelContent } from '../organization/NotificationsPanel';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  side: 'right' | 'top';
  /** Collapsed sidebar: icon only, the label moves to a tooltip */
  collapsed: boolean;
  /** Row classes shared with the other sidebar rows */
  className?: string;
}

/** The notifications row of the sidebar: the same invitations and notifications as the header bell, in a shadcn popover */
export const SidebarNotifications = ({ open, onOpenChange, side, collapsed, className }: Props) => {
  const location = useLocation();
  const { refreshOrganizations } = useOrganization();
  const [pendingCount, setPendingCount] = useState(0);

  const refreshCount = useCallback(async () => {
    try {
      const [invitations, notifications] = await Promise.all([getMyInvitations(), getNotifications(1)]);
      setPendingCount(invitations.length + notifications.unread_count);
    } catch {
      // the badge is a hint only
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getMyInvitations(), getNotifications(1)])
      .then(([invitations, notifications]) => { if (!cancelled) setPendingCount(invitations.length + notifications.unread_count); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [location.pathname]);

  useRegisterAuxiliaryPanelCloser(() => onOpenChange(false));

  const label = pendingCount > 0 ? `Уведомления, непрочитанных: ${pendingCount}` : 'Уведомления';
  const count = pendingCount > 99 ? '99+' : pendingCount;
  const trigger = <PopoverTrigger asChild>
    <button type="button" aria-label={label} className={className}>
      <div className="relative flex w-5 shrink-0 items-center justify-center">
        <Bell className="h-4 w-4" />
        {collapsed && pendingCount > 0 && <span aria-hidden className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#fc8507] px-1 text-[10px] font-bold text-white">{count}</span>}
      </div>
      {!collapsed && <>
        <span className="min-w-0 flex-1 truncate text-left">Уведомления</span>
        {pendingCount > 0 && <span aria-hidden className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#fc8507] px-1.5 text-[10px] font-bold text-white">{count}</span>}
      </>}
    </button>
  </PopoverTrigger>;

  return <Popover open={open} onOpenChange={(next) => { onOpenChange(next); if (next) void refreshCount(); }}>
    {collapsed
      ? <Tooltip><TooltipTrigger asChild>{trigger}</TooltipTrigger><TooltipContent side="right" sideOffset={8}>{label}</TooltipContent></Tooltip>
      : trigger}
    <PopoverContent side={side} align="end" sideOffset={8} className="w-[380px] max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl p-0">
      <div className="max-h-[70vh] overflow-y-auto">
        <NotificationsPanelContent open={open} onAccepted={() => void refreshOrganizations()} onInvitationsChanged={() => void refreshCount()} onNotificationsChanged={() => void refreshCount()} />
      </div>
    </PopoverContent>
  </Popover>;
};
