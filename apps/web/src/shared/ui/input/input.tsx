'use client';

import { Input as InputPrimitive } from '@base-ui/react/input';
import { cn } from '@shared/lib/utils';
import type { ComponentProps } from 'react';
import { useFormControl } from '../use-form-control';

export const Input = (props: ComponentProps<'input'>) => {
  const control = useFormControl(props as Parameters<typeof useFormControl>[0]);

  return (
    <InputPrimitive
      {...props}
      {...(control as ComponentProps<'input'>)}
      data-slot="input"
      className={cn(
        'block min-h-11 w-full min-w-0 rounded-lg border border-solid border-input bg-background px-3 py-2 font-sans text-base leading-normal text-foreground placeholder:text-muted-foreground file:max-w-full file:whitespace-normal file:[overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-55 aria-invalid:border-destructive',
        props.className,
      )}
    />
  );
};
