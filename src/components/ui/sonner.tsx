import type { CSSProperties } from 'react';
import { CircleAlert, CircleCheck, Info, LoaderCircle, TriangleAlert, X } from 'lucide-react';
import { Toaster as Sonner } from 'sonner';
import { useThemeMode } from '@/shared/context/theme.context';

export function Toaster() {
  const { themeMode } = useThemeMode();

  return (
    <Sonner
      theme={themeMode}
      position="top-right"
      visibleToasts={3}
      closeButton
      offset={24}
      mobileOffset={{ top: 'calc(16px + env(safe-area-inset-top))', right: 16, bottom: 16, left: 16 }}
      className="sv-ui toaster"
      containerAriaLabel="Уведомления"
      icons={{
        success: <CircleCheck className="size-4 text-[var(--app-success)]" />,
        info: <Info className="size-4 text-[var(--app-info)]" />,
        warning: <TriangleAlert className="size-4 text-[var(--app-warning)]" />,
        error: <CircleAlert className="size-4 text-destructive" />,
        loading: <LoaderCircle className="size-4 animate-spin" />,
        close: <X className="size-3" />,
      }}
      style={{
        '--normal-bg': 'var(--popover)',
        '--normal-text': 'var(--popover-foreground)',
        '--normal-border': 'var(--border)',
        '--border-radius': 'var(--radius-xl)',
      } as CSSProperties}
      toastOptions={{
        duration: 3000,
        closeButtonAriaLabel: 'Закрыть уведомление',
        classNames: {
          description: 'text-muted-foreground',
          actionButton: 'bg-primary text-primary-foreground',
        },
      }}
    />
  );
}
