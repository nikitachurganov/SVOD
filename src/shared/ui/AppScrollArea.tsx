import type { ComponentProps } from 'react';
import { ScrollArea } from 'radix-ui';

interface AppScrollAreaProps extends ComponentProps<typeof ScrollArea.Root> {
  label: string;
  viewportProps?: ComponentProps<typeof ScrollArea.Viewport>;
  contentProps?: ComponentProps<typeof ScrollArea.Content>;
}

export function AppScrollArea({ label, viewportProps, contentProps, children, ...rootProps }: AppScrollAreaProps) {
  return (
    <ScrollArea.Root type="auto" {...rootProps}>
      <ScrollArea.Viewport tabIndex={0} role="region" aria-label={label} disableImplicitContentElement {...viewportProps}>
        <ScrollArea.Content {...contentProps}>{children}</ScrollArea.Content>
      </ScrollArea.Viewport>
      <ScrollArea.Scrollbar className="app-scrollbar" orientation="vertical">
        <ScrollArea.Thumb className="app-scrollbar__thumb" />
      </ScrollArea.Scrollbar>
    </ScrollArea.Root>
  );
}
