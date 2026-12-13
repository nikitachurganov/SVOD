import type { ComponentProps, ReactNode } from 'react';
import { Button as AntButton } from 'antd';
import { LoaderCircle } from 'lucide-react';
import { Button as UiButton } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { IS_CLASSIC } from '../config/design';

/**
 * The button of the whole app. It takes antd's props, so a screen only changes its import:
 * the production design (IS_CLASSIC) still draws antd's button, the new design draws the shadcn one.
 */
type AntProps = ComponentProps<typeof AntButton>;
export type ButtonType = 'primary' | 'contrast' | 'outline' | 'filled' | 'floating' | 'dashed' | 'text' | 'destructive';
export type AppButtonProps = Omit<AntProps, 'type'> & { type?: AntProps['type'] | ButtonType };

type UiVariant = NonNullable<ComponentProps<typeof UiButton>['variant']>;
type UiSize = NonNullable<ComponentProps<typeof UiButton>['size']>;

const variantOf = ({ type, variant, color, danger }: AppButtonProps): UiVariant => {
  // antd 5+ may describe the look with variant/color instead of type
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

const AppButtonNew = (props: AppButtonProps) => {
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
    // antd-only props that have no meaning for a plain button
    classNames: _classNames,
    styles: _styles,
    rootClassName,
    prefixCls: _prefixCls,
    autoInsertSpace: _autoInsertSpace,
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
  const Button = IS_CLASSIC ? AntButton : AppButtonNew;
  switch (type) {
    case 'floating':
      return <AppButtonNew {...props} type="floating" />;
    case 'contrast':
      return <Button {...props} type="primary" className={cn('button-contrast', props.className)} />;
    case 'destructive':
      return <Button {...props} type="primary" danger />;
    case 'outline':
      return <Button {...props} type="default" />;
    case 'filled':
      return <Button {...props} variant="filled" />;
    default:
      return <Button {...props} type={type} />;
  }
};
