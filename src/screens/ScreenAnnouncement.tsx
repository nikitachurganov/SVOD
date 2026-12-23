import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MousePointer2 } from 'lucide-react';
import { AppModal } from '@/shared/ui/AppModal';
import { useOrganization } from '@/shared/hooks/organization.hooks';
import { useTour } from '@/components/tour/useTour';
import api from '@/shared/lib/api';

export function ScreenAnnouncement({ userId }: { userId: string }) {
  const { step } = useTour();
  const { canEdit, activeOrganization } = useOrganization();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (step || !canEdit || !activeOrganization) return;
    const key = 'svod.release-announcement-seen:screens-2026-12-21:' + userId;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        if (localStorage.getItem(key) || document.querySelector('[role="dialog"]')) return;
        const { data } = await api.get('/screens/available', { signal: controller.signal });
        if (!data?.available || controller.signal.aborted || document.querySelector('[role="dialog"]'))
          return;
        localStorage.setItem(key, '1');
        setOpen(true);
      } catch {
        /* An unavailable module must not block the home page. */
      }
    }, 1500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [userId, step, canEdit, activeOrganization]);
  return (
    <AppModal open={open} title="Проверьте макет в «Экранах»" onCancel={() => setOpen(false)} footer={null}>
      <MousePointer2 size={36} aria-hidden="true" />
      <p>
        Покажите макет на пять секунд или попросите участника найти нужную кнопку. В результатах вы увидите,
        куда он нажал, сколько времени потратил и как объяснил свой выбор.
      </p>
      <Link to="/surveys/new/screens" onClick={() => setOpen(false)}>
        Выбрать сценарий
      </Link>
    </AppModal>
  );
}
