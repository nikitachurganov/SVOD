import type { ReactNode } from 'react';
import { App as AntApp } from 'antd';
import { NotificationsProvider } from '../src/shared/context/notifications.context';
import { ThemeProvider, type ThemeMode } from '../src/shared/context/theme.context';
import { Toaster } from '../src/components/ui/sonner';

export function StoryEnvironment({ children, theme, documentTheme }: { children: ReactNode; theme: ThemeMode; documentTheme?: boolean }) {
  return (
    <ThemeProvider mode={theme} documentTheme={documentTheme}>
      <AntApp>
        <NotificationsProvider>{children}</NotificationsProvider>
      </AntApp>
      <Toaster />
    </ThemeProvider>
  );
}
