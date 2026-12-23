import type { ComponentProps, ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';
import { Button as UiButton, type ButtonType } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type { ButtonType } from '@/components/ui/button';
export type AppButtonProps = Omit<ComponentProps<'button'>, 'type'> & {
  type?: ButtonType | 'default' | 'text' | 'link' | 'filled';
  variant?: 'solid' | 'outlined' | 'dashed' | 'filled' | 'text' | 'link';
  size?: 'small' | 'middle' | 'large';
  htmlType?: ComponentProps<'button'>['type'];
  icon?: ReactNode;
  iconPlacement?: 'start' | 'end';
  iconPosition?: 'start' | 'end';
  shape?: 'default' | 'circle' | 'round';
  loading?: boolean;
  danger?: boolean;
  block?: boolean;
  ghost?: boolean;
  href?: string;
  target?: string;
  rel?: string;
  rootClassName?: string;
};

type UiVariant = NonNullable<ComponentProps<typeof UiButton>['variant']>;
type UiSize = NonNullable<ComponentProps<typeof UiButton>['size']>;

const variantOf = ({ type, variant, color, danger }: AppButtonProps): UiVariant => {
  const kind =
    variant === 'solid' ? 'primary'
      : variant === 'outlined' || variant === 'dashed' ? 'default'
        : variant === 'filled' ? 'filled'
          : variant === 'text' ? 'text'
            : variant === 'link' ? 'link'
              : type ?? 'default';
  const isDanger = danger || color === 'danger' || color === 'red';
  if (kind === 'link') return 'link';
  if (kind === 'text') return 'ghost';
  if (isDanger) return 'destructive';
  if (kind === 'primary') return 'default';
  if (kind === 'filled') return 'secondary';
  if (kind === 'floating') return 'floating';
  return 'outline';
};

const sizeOf = (size: AppButtonProps['size'], iconOnly: boolean): UiSize => {
  if (iconOnly) return size === 'small' ? 'icon-sm' : size === 'large' ? 'icon-lg' : 'icon';
  return size === 'small' ? 'sm' : size === 'large' ? 'lg' : 'default';
};

const Button = (props: AppButtonProps) => {
  const {
    type,
    variant,
    color,
    danger,
    size,
    icon,
    iconPlacement,
    iconPosition,
    loading,
    htmlType = 'button',
    block,
    shape,
    ghost,
    href,
    target,
    className,
    children,
    disabled,
    rootClassName,
    ...rest
  } = props;

  const isLoading = Boolean(loading);
  const iconOnly = (icon != null || isLoading) && (children == null || children === '');
  const uiVariant = variantOf({ type, variant, color, danger });
  const shownIcon: ReactNode = isLoading ? <LoaderCircle className="animate-spin" /> : icon;
  const iconAtEnd = (iconPlacement ?? iconPosition) === 'end';

  const classes = cn(
    block && 'w-full',
    (shape === 'circle' || shape === 'round') && 'rounded-full',
    (variant ?? type) === 'dashed' && 'border-dashed',
    ghost && 'bg-transparent',
    // A dangerous text or link button stays a text button, only red
    danger && (type === 'text' || type === 'link') && 'text-destructive hover:text-destructive',
    rootClassName,
    className,
  );

  const content = (
    <>
      {!iconAtEnd && shownIcon ? <span data-icon="inline-start" className="inline-flex">{shownIcon}</span> : null}
      {children}
      {iconAtEnd && shownIcon ? <span data-icon="inline-end" className="inline-flex">{shownIcon}</span> : null}
    </>
  );

  if (href) {
    const unavailable = disabled || isLoading;
    const { onClick, tabIndex, ...anchorProps } = rest as ComponentProps<'a'>;
    return (
      <UiButton asChild variant={uiVariant} size={sizeOf(size, iconOnly)} className={classes}>
        <a
          {...anchorProps}
          href={unavailable ? undefined : href}
          target={target}
          aria-disabled={unavailable || undefined}
          aria-busy={isLoading || undefined}
          role={unavailable ? 'link' : undefined}
          tabIndex={unavailable ? -1 : tabIndex}
          onClick={(event) => {
            if (unavailable) { event.preventDefault(); return; }
            onClick?.(event);
          }}
        >
          {content}
        </a>
      </UiButton>
    );
  }

  return (
    <UiButton
      {...(rest as ComponentProps<'button'>)}
      type={htmlType}
      variant={uiVariant}
      size={sizeOf(size, iconOnly)}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={classes}
    >
      {content}
    </UiButton>
  );
};

export const AppButton = ({ type, ...props }: AppButtonProps) => {
  switch (type) {
    case 'floating':
      return <Button {...props} type="floating" />;
    case 'contrast':
      return <Button {...props} type="primary" className={cn('button-contrast', props.className)} />;
    case 'destructive':
      return <Button {...props} type="primary" danger />;
    case 'outline':
      return <Button {...props} type="default" />;
    case 'ghost':
      return <Button {...props} type="text" />;
    case 'secondary':
    case 'filled':
      return <Button {...props} variant="filled" />;
    default:
      return <Button {...props} type={type} />;
  }
};
