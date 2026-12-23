import type { ComponentProps } from 'react';
import { Accordion as Primitive } from 'radix-ui';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Accordion(props: ComponentProps<typeof Primitive.Root>) {
  return <Primitive.Root data-slot="accordion" {...props} />;
}

export function AccordionItem({ className, ...props }: ComponentProps<typeof Primitive.Item>) {
  return <Primitive.Item data-slot="accordion-item" className={cn('min-w-0 rounded-lg bg-fill', className)} {...props} />;
}

export function AccordionTrigger({ children, className, ...props }: ComponentProps<typeof Primitive.Trigger>) {
  return <Primitive.Header className="m-0 flex">
    <Primitive.Trigger data-slot="accordion-trigger" className={cn(
      'flex w-full items-center justify-between gap-2 rounded-lg p-3 text-left text-sm font-medium text-foreground hover:bg-fill-hover focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 [&[data-state=open]>svg:last-child]:rotate-180',
      className,
    )} {...props}>
      {children}
      <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground motion-safe:transition-transform" />
    </Primitive.Trigger>
  </Primitive.Header>;
}

export function AccordionContent({ children, className, ...props }: ComponentProps<typeof Primitive.Content>) {
  return <Primitive.Content data-slot="accordion-content" className="text-sm" {...props}>
    <div className={cn('px-3 pb-3', className)}>{children}</div>
  </Primitive.Content>;
}
