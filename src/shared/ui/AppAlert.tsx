import { useState, type CSSProperties, type ReactNode } from 'react';
import { Alert as AntAlert } from 'antd';
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { IS_CLASSIC } from '../config/design';

const icons = { success: CircleCheck, info: Info, warning: TriangleAlert, error: CircleAlert };
const variants = { success: 'success', info: 'info', warning: 'warning', error: 'destructive' } as const;

interface AppAlertProps {
  type?: keyof typeof icons;
  title?: ReactNode;
  message?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
  showIcon?: boolean;
  banner?: boolean;
  closable?: boolean;
  onClose?: () => void;
  className?: string;
  style?: CSSProperties;
}

export function AppAlert({
  type,
  title,
  message,
  description,
  action,
  icon,
  showIcon,
  banner,
  closable,
  onClose,
  className,
  style,
}: AppAlertProps) {
  const [dismissed, setDismissed] = useState(false);
  const heading = title ?? message;
  if (IS_CLASSIC) {
    return <AntAlert {...{ type, description, action, icon, showIcon, banner, closable, onClose, className, style }} title={heading} />;
  }
  if (dismissed) return null;

  const kind = type ?? (banner ? 'warning' : 'info');
  const Icon = icons[kind];
  return (
    <Alert variant={variants[kind]} className={cn('sv-ui', banner && 'w-auto', className)} style={style}>
      {(showIcon ?? banner) && (
        <div data-slot="alert-icon" className="shrink-0 pt-0.5" aria-hidden="true">
          {icon ?? <Icon className="size-4" />}
        </div>
      )}
      <div data-slot="alert-content" className={cn('min-w-0 flex-[1_1_10rem] space-y-1 break-words', banner && 'max-[600px]:basis-[calc(100%_-_28px)]')}>
        {heading != null && <AlertTitle>{heading}</AlertTitle>}
        {description != null && <AlertDescription>{description}</AlertDescription>}
      </div>
      {action != null && (
        <div data-slot="alert-action" className={cn('max-w-full shrink-0 self-center', banner && 'max-[600px]:ms-7')}>
          {action}
        </div>
      )}
      {closable && (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          className="-mt-0.5 -mr-1 text-muted-foreground"
          aria-label="Закрыть сообщение"
          onClick={() => {
            setDismissed(true);
            onClose?.();
          }}
        >
          <X aria-hidden="true" />
        </Button>
      )}
    </Alert>
  );
}
