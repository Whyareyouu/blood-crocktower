'use client';

import { cn } from '@shared/lib/utils';
import type { ComponentProps } from 'react';
import { useFormControl } from '../use-form-control';

export const Textarea = (props: ComponentProps<'textarea'>) => {
  const control = useFormControl(props as Parameters<typeof useFormControl>[0]);

  return (
    <textarea
      {...props}
      {...(control as ComponentProps<'textarea'>)}
      data-slot="textarea"
      className={cn(
        'block min-h-24 w-full min-w-0 resize-y rounded-lg border border-solid border-input bg-background px-3 py-2 font-sans text-base leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-55 aria-invalid:border-destructive',
        props.className,
      )}
    />
  );
};
