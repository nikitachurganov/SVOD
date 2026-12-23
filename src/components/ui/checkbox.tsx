import type { ComponentProps } from 'react';
import { Checkbox as Primitive } from 'radix-ui';
import { Check, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

export function CheckboxRoot({ className, ...props }: ComponentProps<typeof Primitive.Root>) {
  return <Primitive.Root {...props} data-slot="checkbox" className={cn('sv-choice-icon', className)}>
    <Primitive.Indicator data-slot="checkbox-indicator">
      {props.checked === 'indeterminate' ? <Minus /> : <Check />}
    </Primitive.Indicator>
  </Primitive.Root>;
}
