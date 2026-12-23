import type { ComponentProps } from 'react';
import { Switch as Primitive } from 'radix-ui';
import { cn } from '@/lib/utils';
import type { FieldSize } from '@/shared/ui/fieldSize';

export function SwitchRoot({ size, className, children, ...props }: ComponentProps<typeof Primitive.Root> & { size?: FieldSize }) {
  return <Primitive.Root {...props} data-slot="switch" data-size={size}
    className={cn('sv-switch peer shrink-0 motion-safe:transition-colors', className)}>
    <Primitive.Thumb data-slot="switch-thumb" className="pointer-events-none rounded-full motion-safe:transition-[left]" />
    {children}
  </Primitive.Root>;
}
