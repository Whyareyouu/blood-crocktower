'use client';

import { ChevronDown } from 'lucide-react';
import { cn } from '@shared/lib/utils';
import type { ComponentProps } from 'react';
import { useFormControl } from '../use-form-control';

// Адаптация shadcn/ui base/native-select, лицензия — ../SHADCN-LICENSE.md.
export const Select = (props: ComponentProps<'select'>) => {
  const control = useFormControl(props as Parameters<typeof useFormControl>[0]);

  return (
    <div data-slot="native-select-wrapper" className="group/native-select relative w-full min-w-0">
      <select
        {...props}
        {...(control as ComponentProps<'select'>)}
        data-slot="native-select"
        className={cn(
          'block min-h-11 w-full min-w-0 appearance-none rounded-lg border border-solid border-input bg-background ps-3 pe-9 py-2 font-sans text-base leading-normal text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-55 aria-invalid:border-destructive',
          props.className,
        )}
      />
      <ChevronDown
        data-slot="native-select-icon"
        className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground group-has-[select:disabled]/native-select:opacity-55"
        aria-hidden="true"
      />
    </div>
  );
};
