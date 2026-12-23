import { Button as UiButton } from '@/components/ui/button';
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
  className?: string;
}

/** The bell in the header: invitations and notifications in a shadcn popover */
export const NotificationsBell = ({ open, onOpenChange, className }: Props) => {
  const location = useLocation();
  const { refreshOrganizations } = useOrganization();
  const [pendingCount, setPendingCount] = useState(0);
  const [hintOpen, setHintOpen] = useState(false);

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

  return <Popover open={open} onOpenChange={(next) => { setHintOpen(false); onOpenChange(next); if (next) void refreshCount(); }}>
    {/* The hint and the panel open from the same button: the hint gives way to the panel */}
    <Tooltip open={hintOpen && !open} onOpenChange={setHintOpen}>
      <TooltipTrigger asChild>
        <PopoverTrigger asChild>
          <UiButton variant="ghost" size="icon-sm" type="button" aria-label={label} className={className}>
            <span className="relative flex items-center justify-center">
              <Bell className="h-4 w-4" />
              {pendingCount > 0 && <span aria-hidden className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">{count}</span>}
            </span>
          </UiButton>
        </PopoverTrigger>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6}>{label}</TooltipContent>
    </Tooltip>
    <PopoverContent side="bottom" align="end" sideOffset={8} className="w-[380px] max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl p-0">
      <div className="max-h-[70vh] overflow-y-auto p-4">
        <NotificationsPanelContent open={open} onAccepted={() => void refreshOrganizations()} onInvitationsChanged={() => void refreshCount()} onNotificationsChanged={() => void refreshCount()} />
      </div>
    </PopoverContent>
  </Popover>;
};
