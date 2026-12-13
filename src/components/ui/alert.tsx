import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

const variantClasses = {
  default: 'border-border bg-card [--alert-accent:var(--foreground)]',
  info: 'border-border bg-card [--alert-accent:var(--app-info,var(--foreground))]',
  success: 'border-border bg-card [--alert-accent:var(--app-success,var(--foreground))]',
  warning: 'border-border bg-card [--alert-accent:var(--app-warning,var(--foreground))]',
  destructive: 'border-destructive/30 bg-card [--alert-accent:var(--destructive)]',
};

function Alert({
  variant = 'default',
  className,
  ...props
}: ComponentProps<'div'> & { variant?: keyof typeof variantClasses }) {
  return (
    <div
      data-slot="alert"
      role={variant === 'destructive' ? 'alert' : 'status'}
      className={cn(
        'flex w-full min-w-0 flex-wrap items-start gap-x-3 gap-y-2 rounded-lg border border-solid px-4 py-3 text-sm text-card-foreground',
        '[&>[data-slot=alert-icon]]:text-[var(--alert-accent)]',
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
}

function AlertTitle({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="alert-title" className={cn('text-sm font-medium leading-5', className)} {...props} />;
}

function AlertDescription({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="alert-description" className={cn('text-sm leading-5 text-muted-foreground', className)} {...props} />;
}

export { Alert, AlertTitle, AlertDescription };
