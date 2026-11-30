import type { ComponentProps } from 'react';
import { cn } from '@shared/lib/utils';

// Адаптация shadcn/ui base-nova/card, лицензия — ../SHADCN-LICENSE.md.
export const Card = ({ className, ...props }: ComponentProps<'div'>) => (
  <div
    {...props}
    data-slot="card"
    className={cn(
      'flex min-w-0 flex-col gap-6 rounded-xl border border-solid border-(--border) bg-card p-6 text-card-foreground',
      className,
    )}
  />
);

export const CardContent = ({ className, ...props }: ComponentProps<'div'>) => (
  <div {...props} data-slot="card-content" className={cn('min-w-0', className)} />
);
