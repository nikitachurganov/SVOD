import { cn } from '@/lib/utils';

interface Props {
  /** «Фамилия Имя»: its first letter stands in when there is no photo */
  name: string;
  /** A key of the folder palette the person chose; black without one */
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
      'flex items-center justify-center font-bold text-white',
      isSquare ? 'bg-[var(--primitive-background-brand)] text-xs' : 'bg-black text-[11px]',
      color && 'bg-[var(--folder-color)]',
      className,
    )}
  >{name.trim().charAt(0).toUpperCase() || '?'}</span>;
};
