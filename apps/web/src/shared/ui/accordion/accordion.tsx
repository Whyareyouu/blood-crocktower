'use client';

import { Accordion as Primitive } from '@base-ui/react/accordion';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@shared/lib/utils';
import type { StyledProps } from '@shared/lib/utils';

// Адаптация shadcn/ui base-nova/accordion без анимации высоты.
export const Accordion = ({ className, ...props }: StyledProps<Primitive.Root.Props>) => (
  <Primitive.Root
    {...props}
    data-slot="accordion"
    className={cn('flex w-full flex-col', className)}
  />
);

export const AccordionItem = ({ className, ...props }: StyledProps<Primitive.Item.Props>) => (
  <Primitive.Item
    {...props}
    data-slot="accordion-item"
    className={cn('border-0 border-b border-solid border-(--border)', className)}
  />
);

export const AccordionTrigger = ({
  className,
  children,
  ...props
}: StyledProps<Primitive.Trigger.Props>) => (
  <Primitive.Header className="m-0 flex">
    <Primitive.Trigger
      {...props}
      data-slot="accordion-trigger"
      className={cn(
        'group flex min-h-11 flex-1 items-center justify-between gap-4 rounded-lg border-0 bg-transparent py-4 text-start font-sans text-base font-medium text-foreground hover:underline',
        className,
      )}
    >
      {children}
      <ChevronDown className="size-5 shrink-0 group-aria-expanded:hidden" aria-hidden="true" />
      <ChevronUp className="hidden size-5 shrink-0 group-aria-expanded:inline" aria-hidden="true" />
    </Primitive.Trigger>
  </Primitive.Header>
);

export const AccordionContent = ({ className, ...props }: StyledProps<Primitive.Panel.Props>) => (
  <Primitive.Panel
    {...props}
    data-slot="accordion-content"
    className={cn('pb-5 text-base leading-relaxed', className)}
  />
);
