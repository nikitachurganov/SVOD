import type { ComponentProps } from 'react';
import { LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const variants = {
  primary: 'default',
  contrast: 'default',
  outline: 'outline',
  filled: 'secondary',
  floating: 'floating',
  dashed: 'outline',
  text: 'ghost',
  destructive: 'destructive',
  ghost: 'ghost',
} as const;

const sizes = {
  xs: 'icon-xs',
  sm: 'icon-sm',
  md: 'icon',
  lg: 'icon-lg',
} as const;

export type IconButtonProps = Omit<ComponentProps<typeof Button>, 'variant' | 'size' | 'asChild'> & {
  variant?: keyof typeof variants;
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
        variant === 'ghost' && 'bg-transparent focus-visible:bg-fill disabled:bg-fill',
        size === 'lg' && '[&_svg:not([class*="size-"])]:size-5',
        className,
      )}
    >
      {loading ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : children}
    </Button>
  );
}
