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
  const profileFallback = !isTeam && !avatarColor && !picture
    ? 'bg-[var(--app-contrast-action)] text-[color:var(--app-contrast-action-text)]'
    : undefined;

  return (
    <Button
      {...props}
      variant={isTeam ? 'secondary' : 'ghost'}
      size={compact ? 'icon-sm' : 'sm'}
      aria-label={ariaLabel ?? (compact ? name : undefined)}
      data-account-trigger={variant}
      className={cn(
        'group/account-menu gap-2 text-sm font-semibold tracking-tight',
        isTeam && 'bg-background bg-clip-border',
        compact ? 'justify-center p-0' : 'min-w-0 justify-start pl-1 pr-2',
        isTeam && !compact && 'w-full',
        className,
      )}
    >
      <UserAvatar
        name={name}
        color={avatarColor}
        picture={picture}
        shape={isTeam ? 'rounded-square' : 'circle'}
        className={profileFallback}
      />
      {!compact && (
        <>
          <span className={cn('min-w-0 flex-1 truncate text-left', !isTeam && 'max-w-44')}>{name}</span>
          <span className="flex size-5 shrink-0 items-center justify-center text-muted-foreground" aria-hidden="true">
            <Icon className={isTeam ? 'size-3.5' : 'size-3 group-aria-expanded/account-menu:rotate-180'} />
          </span>
        </>
      )}
    </Button>
  );
}
