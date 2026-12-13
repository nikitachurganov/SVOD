import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

const sizes = {
  sm: 'min-h-5 px-2 py-0.5 text-xs leading-4',
  md: 'min-h-6 px-2 py-0.5 text-xs leading-4',
  lg: 'min-h-8 px-3 py-1 text-sm leading-5',
};

const tones = {
  neutral: '[--tag-background:var(--fill)] text-foreground',
  brand: '[--tag-background:var(--primitive-background-brand)] text-[color:var(--primitive-text-on-brand)]',
  info: '[--tag-background:var(--primitive-background-info)] text-[color:var(--primitive-text-info)]',
  success: '[--tag-background:var(--primitive-background-success)] text-[color:var(--primitive-text-success)]',
  warning: '[--tag-background:var(--primitive-background-warning)] text-[color:var(--primitive-text-warning)]',
  danger: '[--tag-background:var(--primitive-background-error)] text-[color:var(--primitive-text-error)]',
};

type TagProps = {
  size?: keyof typeof sizes;
  tone?: keyof typeof tones;
} & (
  | ({ interactive: true } & Omit<ComponentProps<'button'>, 'type'>)
  | ({ interactive?: false } & ComponentProps<'span'>)
);

export function Tag({ size = 'sm', tone = 'neutral', className, ...props }: TagProps) {
  const classes = cn(
    'inline-flex w-fit max-w-full items-center gap-1.5 rounded-lg bg-[var(--tag-background)] text-left whitespace-normal',
    '[&_svg]:size-[1em] [&_svg]:shrink-0',
    sizes[size], tones[tone], className,
  );
  const data = { 'data-slot': 'tag', 'data-tone': tone, 'data-size': size };

  if (props.interactive) {
    const { interactive: _interactive, ...buttonProps } = props;
    return (
      <button {...buttonProps} {...data} type="button" className={cn(
        'transition-colors enabled:cursor-pointer enabled:hover:bg-[color-mix(in_srgb,currentColor_10%,var(--tag-background))]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--button-focus-ring,var(--ring))] disabled:opacity-50',
        classes,
      )} />
    );
  }

  const { interactive: _interactive, ...spanProps } = props;
  return <span {...spanProps} {...data} className={classes} />;
}
