'use client';

import { Progress as ProgressPrimitive } from '@base-ui/react/progress';
import { cn } from '@shared/lib/utils';

// Адаптация shadcn/ui base/progress, лицензия в ../SHADCN-LICENSE.md.
export const Progress = ({ className, ...props }: ProgressPrimitive.Root.Props) => (
  <ProgressPrimitive.Root data-slot="progress" className={cn('w-full', className)} {...props}>
    <ProgressPrimitive.Track className="h-1.5 overflow-hidden rounded-full bg-muted">
      <ProgressPrimitive.Indicator className="h-full bg-link motion-safe:transition-[width] motion-safe:duration-250 motion-safe:ease-linear" />
    </ProgressPrimitive.Track>
  </ProgressPrimitive.Root>
);
