import { Button as UiButton } from '@/components/ui/button';
import { isSupportView } from '@/shared/lib/diagnosticAccess';
import { DotBadge } from '@/components/ui/dot-badge';
import { useEffect, useState } from 'react';
import { Newspaper } from 'lucide-react';
import {getPlans} from '@/shared/api/billing.api';
import { CHANGELOG } from '../../shared/config/changelog';
import { useMediaQuery } from '../../shared/hooks/useMediaQuery';
import { BottomSheetContent } from '@/components/ui/bottom-sheet';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

const TITLE = 'Что нового?';

const dateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
// The time keeps the day from slipping back in time zones west of Greenwich
const formatDate = (date: string) => dateFormat.format(new Date(`${date}T00:00:00`)).replace(' г.', '');

const renderEntries = (list: typeof CHANGELOG) => list.map(({ title, date, changes }) => (
  <article key={`${date}-${title}`} className="border-0 border-t border-solid border-black/10 py-4 first:border-t-0 first:pt-0 last:pb-0 dark:border-white/10">
    <h3 className="m-0 text-sm font-semibold text-foreground">{title}</h3>
    <time dateTime={date} className="mt-0.5 block text-xs text-muted-foreground">{formatDate(date)}</time>
    <ul className="mt-2 mb-0 flex list-disc flex-col gap-1 pl-4 text-sm text-foreground/80 marker:text-muted-foreground">
      {changes.map((change) => <li key={change}>{change}</li>)}
    </ul>
  </article>
));

/** The header button with the service's changelog: a dialog on a computer, a bottom sheet on a phone */
export const WhatsNew = ({ className, userId }: { className?: string; userId?: string }) => {
  const [refunds,showRefunds]=useState(false)
  useEffect(()=>{ if(userId) void getPlans().then(p=>showRefunds(!!p.refunds_enabled)).catch(()=>{}) },[userId])
  const list=CHANGELOG.filter(r=>!r.refunds||refunds)
  const entries=renderEntries(list)
  const latestReleaseKey=list[0].date+':'+list[0].title
  const isPhone = useMediaQuery('(max-width: 767px)');
  const [open, setOpen] = useState(false);
  const storageKey = userId && !isSupportView ? `svod.changelog-read:${userId}` : null;
  const [readRelease, setReadRelease] = useState<string | null>(() => {
    try { return storageKey ? window.localStorage.getItem(storageKey) : null; }
    catch { return null; }
  });
  const hasUnread = Boolean(storageKey && latestReleaseKey && readRelease !== latestReleaseKey);

  useEffect(() => {
    if (!storageKey) return;
    const syncReadRelease = (event: StorageEvent) => {
      if (event.key === storageKey) setReadRelease(event.newValue);
    };
    window.addEventListener('storage', syncReadRelease);
    return () => window.removeEventListener('storage', syncReadRelease);
  }, [storageKey]);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next || !latestReleaseKey || !storageKey) return;
    setReadRelease(latestReleaseKey);
    try { window.localStorage.setItem(storageKey, latestReleaseKey); }
    catch { /* This session still remembers that the list was opened. */ }
  };
  const close = () => { setOpen(false); return true; };

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogTrigger asChild>
      {/* Narrow headers keep the icon only: the name stays for screen readers */}
      <UiButton variant="ghost" size="sm" type="button" aria-label={TITLE} aria-description={hasUnread ? 'Есть непрочитанные обновления' : undefined} title={TITLE} className={cn(className, 'w-9 px-0 lg:w-auto lg:gap-2 lg:px-3')}>
        <DotBadge showDot={hasUnread} aria-hidden="true">
          <Newspaper className="h-4 w-4" />
        </DotBadge>
        <span className="hidden lg:block">{TITLE}</span>
      </UiButton>
    </DialogTrigger>
    {isPhone
      ? <BottomSheetContent close={close}>
        <DialogTitle className="shrink-0 pb-2 text-base font-semibold">{TITLE}</DialogTitle>
        <div className="shrink-0">{entries}</div>
      </BottomSheetContent>
      : <DialogContent aria-describedby={undefined} className="sv-ui flex max-h-[80dvh] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-lg">
        <DialogTitle className="shrink-0 px-5 pt-5 pb-3 text-base font-semibold">{TITLE}</DialogTitle>
        {/* Focusable, so the arrow keys scroll the list */}
        <div tabIndex={0} className="min-h-0 overflow-y-auto px-5 pb-5">{entries}</div>
      </DialogContent>}
  </Dialog>;
};
