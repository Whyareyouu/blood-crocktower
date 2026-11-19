'use client';

import { cn } from '@shared/lib/utils';
import type { ComponentProps } from 'react';
import { useFormControl } from '../use-form-control';

export const Select = (props: ComponentProps<'select'>) => {
  const control = useFormControl(props as Parameters<typeof useFormControl>[0]);

  return (
    <select
      {...props}
      {...(control as ComponentProps<'select'>)}
      data-slot="native-select"
      className={cn(
        'block min-h-11 w-full min-w-0 rounded-lg border border-solid border-input bg-background px-3 py-2 font-sans text-base leading-normal text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-55 aria-invalid:border-destructive',
        props.className,
      )}
    />
  );
};
