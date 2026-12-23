import { cn } from '@/lib/utils';

interface Props {
  /** «Фамилия Имя»: its first letter stands in when there is no photo */
  name: string;
  /** A key of the folder palette the person chose. Defaults to the theme's contrast surface. */
  color?: string | null;
  picture?: string | null;
  shape?: 'circle' | 'rounded-square';
  /** Read out by screen readers; without it the avatar is decoration beside a written name */
  label?: string;
  className?: string;
}

/** A person's avatar, the same in the header, in lists and in the profile */
export const UserAvatar = ({ name, color, picture, label, shape = 'circle', className }: Props) => {
  const isSquare = shape === 'rounded-square';
  const geometry = cn('size-6 shrink-0', isSquare ? 'rounded-sm' : 'rounded-full');
  if (picture) return <img src={picture} alt={label ?? ''} className={cn(geometry, 'object-cover', className)} />;
  return <span
    role={label ? 'img' : undefined}
    aria-label={label}
    aria-hidden={label ? undefined : true}
    data-folder-color={color || undefined}
    className={cn(
      geometry,
      'flex items-center justify-center font-bold',
      isSquare ? 'bg-[var(--primitive-background-brand)] text-xs' : 'bg-[var(--primitive-background-contrast)] text-[11px]',
      isSquare || color ? 'text-[color:var(--primitive-text-always-white)]' : 'text-[color:var(--primitive-text-inverse)]',
      color && 'bg-[var(--folder-color)]',
      className,
    )}
  >{name.trim().charAt(0).toUpperCase() || '?'}</span>;
};
