import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { Input } from './input';
import { IconButton, type IconButtonProps } from './icon-button';

export function InputGroup({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="input-group" className={cn('sv-field sv-box', className)} {...props} />;
}

export function InputGroupInput(props: ComponentProps<typeof Input>) {
  return <Input {...props} variant="group" />;
}

export function InputGroupButton({ className, ...props }: Omit<IconButtonProps, 'size' | 'variant'>) {
  return <IconButton variant="ghost" size="compact" className={cn(
    'sv-field-action size-6 rounded-md text-muted-foreground hover:text-foreground', className,
  )} {...props} />;
}
