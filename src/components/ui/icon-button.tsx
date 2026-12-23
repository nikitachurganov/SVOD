import type { ComponentProps } from 'react';
import { LoaderCircle } from 'lucide-react';
import { Button, type ButtonType } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const variants = {
  primary: 'default',
  contrast: 'default',
  outline: 'outline',
  secondary: 'secondary',
  floating: 'floating',
  dashed: 'outline',
  destructive: 'destructive',
  ghost: 'ghost',
} as const satisfies Record<ButtonType, ComponentProps<typeof Button>['variant']>;

const sizes = {
  xs: 'icon-xs',
  compact: 'icon-compact',
  sm: 'icon-sm',
  md: 'icon',
  lg: 'icon-lg',
} as const;

export type IconButtonProps = Omit<ComponentProps<typeof Button>, 'variant' | 'size' | 'asChild'> & {
  variant?: ButtonType;
  size?: keyof typeof sizes;
  loading?: boolean;
  'aria-label': string;
};

export function IconButton({
  variant = 'primary', size = 'xs', loading = false, disabled, className, children, ...props
}: IconButtonProps) {
  return (
    <Button
      {...props}
      variant={variants[variant]}
      size={sizes[size]}
      data-icon-button-type={variant}
      aria-busy={loading || props['aria-busy']}
      disabled={disabled || loading}
      className={cn(
        variant === 'contrast' && 'button-contrast',
        variant === 'dashed' && 'border-dashed',
        variant === 'floating' && 'rounded-full',
        size === 'lg' && "[&_svg:not([class*='size-'])]:size-5",
        className,
      )}
    >
      {loading ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : children}
    </Button>
  );
}
