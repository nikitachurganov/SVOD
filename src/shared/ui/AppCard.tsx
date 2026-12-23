import type { CSSProperties, ReactNode } from 'react';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface AppCardProps {
  title?: ReactNode;
  children: ReactNode;
  size?: 'small';
  style?: CSSProperties;
  className?: string;
  bodyStyle?: CSSProperties;
}

export function AppCard({ title, children, size, className, style, bodyStyle }: AppCardProps) {
  const registry = className?.split(' ').includes('registry-page__card');
  return (
    <Card size={size ? 'sm' : 'default'} style={style} className={cn(
      'min-w-0 gap-0 py-0 overflow-visible',
      registry && 'rounded-none border-0 bg-transparent ring-0',
      className,
    )}>
      {title != null && (
        <CardHeader className="border-b border-border py-3">
          <CardTitle>{title}</CardTitle>
        </CardHeader>
      )}
      <div data-slot="card-content" style={{ padding: registry ? 0 : 'var(--card-spacing)', ...bodyStyle }}>
        {children}
      </div>
    </Card>
  );
}
