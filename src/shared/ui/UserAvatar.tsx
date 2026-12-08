import { cn } from '@/lib/utils';

interface Props {
  /** «Фамилия Имя»: its first letter stands in when there is no photo */
  name: string;
  /** A key of the folder palette the person chose; black without one */
  color?: string | null;
  picture?: string | null;
  /** Read out by screen readers; without it the avatar is decoration beside a written name */
  label?: string;
  className?: string;
}

/** A person's avatar, the same in the header, in lists and in the profile */
export const UserAvatar = ({ name, color, picture, label, className }: Props) => {
  const shape = 'size-6 shrink-0 rounded-full';
  if (picture) return <img src={picture} alt={label ?? ''} className={cn(shape, 'object-cover', className)} />;
  return <span
    role={label ? 'img' : undefined}
    aria-label={label}
    aria-hidden={label ? undefined : true}
    data-folder-color={color || undefined}
    className={cn(shape, 'flex items-center justify-center bg-black text-[11px] font-bold text-white', color && 'bg-[var(--folder-color)]', className)}
  >{name.trim().charAt(0).toUpperCase() || '?'}</span>;
};
