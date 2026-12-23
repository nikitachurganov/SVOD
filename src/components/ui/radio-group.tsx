import type { ComponentProps } from 'react';
import { RadioGroup as Primitive } from 'radix-ui';
import { cn } from '@/lib/utils';

export function RadioGroupRoot({ className, ...props }: ComponentProps<typeof Primitive.Root>) {
  return <Primitive.Root {...props} data-slot="radio-group" className={cn('sv-choice-group', className)} />;
}

export function RadioGroupItem({ className, children, ...props }: ComponentProps<typeof Primitive.Item>) {
  return <Primitive.Item {...props} data-slot="radio-group-item" className={cn(children == null && 'sv-choice-icon', className)}>
    {children ?? <Primitive.Indicator data-slot="radio-group-indicator" />}
  </Primitive.Item>;
}
