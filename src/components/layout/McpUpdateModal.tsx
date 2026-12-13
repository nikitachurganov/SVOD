import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { BottomSheetContent } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import mcpUpdateImage from '../../assets/mcp-update.jpg';
import { getMcpConnections } from '../../shared/api/mcp.api';
import { IS_CLASSIC } from '../../shared/config/design';
import { MCP_PROFILE_PATH } from '../../shared/config/mcp';
import { useMediaQuery } from '../../shared/hooks/useMediaQuery';
import { useTour } from '../tour/useTour';
import { hasSeenDesignUpdate, subscribeToDesignUpdateSeen } from './designUpdateSeen';

const ANNOUNCEMENT_KEY = 'svod.release-announcement-seen:mcp-2026-12-11';

function wasShown(key: string) {
  try { return window.localStorage.getItem(key) === '1'; }
  catch { return true; }
}

export function McpUpdateModal({ userId, onboardingOpen }: { userId: string; onboardingOpen: boolean }) {
  const isPhone = useMediaQuery('(max-width: 767px)');
  const { step: tourStep } = useTour();
  const storageKey = `${ANNOUNCEMENT_KEY}:${userId}`;
  const [unseen] = useState(() => !wasShown(storageKey));
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const redesignSeen = useSyncExternalStore(
    subscribeToDesignUpdateSeen,
    () => IS_CLASSIC || hasSeenDesignUpdate(userId),
    () => true,
  );

  useEffect(() => {
    if (!unseen) return;
    const controller = new AbortController();
    getMcpConnections(controller.signal).then(({ url }) => {
      if (!controller.signal.aborted) setEnabled(Boolean(url));
    }).catch(() => { /* An unavailable server can be checked again on the next visit. */ });
    return () => controller.abort();
  }, [unseen]);

  useEffect(() => {
    if (!enabled || onboardingOpen || tourStep || !redesignSeen) return;
    // Let an onboarding or redesign dialog finish its closing animation.
    const timer = window.setTimeout(() => {
      if (wasShown(storageKey)) return;
      try { window.localStorage.setItem(storageKey, '1'); }
      catch { /* The current visit can still show the announcement. */ }
      setOpen(true);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [enabled, onboardingOpen, redesignSeen, storageKey, tourStep]);

  const close = () => { setOpen(false); return true; };
  const focusTitle = (event: Event) => {
    if (!titleRef.current) return;
    event.preventDefault();
    titleRef.current.focus({ preventScroll: true });
  };
  const content = (
    <div className="flex flex-col gap-4">
      <DialogTitle ref={titleRef} tabIndex={-1} className="pr-8 text-xl leading-tight font-semibold outline-none">
        Подключите свой ИИ к СВОДу
      </DialogTitle>
      <div className="relative aspect-[5/2] w-full overflow-hidden rounded-xl">
        <img src={mcpUpdateImage} alt="" width={1200} height={800} className="absolute inset-0 size-full object-cover" />
      </div>
      <DialogDescription className="m-0 text-sm leading-6">
        Создавайте тесты, анализируйте ответы и сохраняйте выводы в СВОДе прямо из Claude, Cursor или ChatGPT.
        Подключение через MCP теперь доступно в профиле.
      </DialogDescription>
      <Button asChild className="min-h-11 w-full sm:min-h-9 sm:w-auto sm:self-start">
        <Link to={MCP_PROFILE_PATH} onClick={close}>
          Настроить подключение <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {isPhone ? (
        <BottomSheetContent close={close} onOpenAutoFocus={focusTitle}>
          {content}
        </BottomSheetContent>
      ) : (
        <DialogContent
          onOpenAutoFocus={focusTitle}
          className="sv-ui max-h-[85dvh] overflow-y-auto rounded-2xl p-5 sm:max-w-lg"
        >
          {content}
        </DialogContent>
      )}
    </Dialog>
  );
}
