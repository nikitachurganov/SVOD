import type { ComponentProps } from 'react';
import { ArrowLeftRight, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { UserAvatar } from '@/shared/ui/UserAvatar';
import './account-menu-trigger.css';

type Props = Omit<ComponentProps<typeof Button>, 'asChild' | 'children' | 'variant' | 'size'> & {
  variant?: 'default' | 'ghost';
  name: string;
  avatarColor?: string | null;
  picture?: string | null;
  compact?: boolean;
};

export function AccountMenuTrigger({
  variant = 'default',
  name,
  avatarColor,
  picture,
  compact = false,
  className,
  'aria-label': ariaLabel,
  ...props
}: Props) {
  const isTeam = variant === 'default';
  const Icon = isTeam ? ArrowLeftRight : ChevronDown;

  return (
    <Button
      {...props}
      variant="secondary"
      size={compact ? 'icon-sm' : 'sm'}
      aria-label={ariaLabel ?? (compact ? name : undefined)}
      data-account-trigger={variant}
      className={cn(
        'group/account-menu gap-2 border-0 text-sm leading-5 font-normal',
        isTeam ? 'bg-background' : 'bg-transparent',
        'hover:bg-[var(--surface-01-hover)] active:bg-[var(--surface-01-pressed)] aria-expanded:bg-[var(--semantic-layers-page)]',
        compact ? 'justify-center p-0' : 'min-w-0 justify-start pl-1 pr-2',
        isTeam && !compact && 'w-full',
        className,
      )}
    >
      <span className="flex size-7 shrink-0 items-center justify-center">
        <UserAvatar
          name={name}
          color={avatarColor}
          picture={picture}
          shape={isTeam ? 'rounded-square' : 'circle'}
          className={isTeam ? 'size-7' : 'font-semibold'}
        />
      </span>
      {!compact && (
        <>
          <span className={cn('min-w-0 flex-1 truncate text-left', !isTeam && 'max-w-44')}>{name}</span>
          <span className="flex size-5 shrink-0 items-center justify-center text-[color:var(--primitive-icon-primary)] opacity-[0.7273]" aria-hidden="true">
            <Icon className={isTeam ? 'size-3.5' : 'size-3 group-aria-expanded/account-menu:rotate-180'} />
          </span>
        </>
      )}
    </Button>
  );
}
