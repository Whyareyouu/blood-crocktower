'use client';

import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@shared/lib/utils';

const fieldVariants = cva('group/field flex min-w-0 gap-2 data-[invalid=true]:text-destructive', {
  variants: {
    orientation: {
      vertical: 'flex-col',
      horizontal: 'flex-row flex-wrap items-center',
      responsive: 'flex-col @md/field-group:flex-row @md/field-group:items-center',
    },
  },
  defaultVariants: { orientation: 'vertical' },
});

export const Field = ({
  className,
  orientation = 'vertical',
  ...props
}: ComponentProps<'div'> & VariantProps<typeof fieldVariants>) => (
  <div
    {...props}
    role="group"
    data-slot="field"
    data-orientation={orientation}
    className={cn(fieldVariants({ orientation }), className)}
  />
);

export const FieldGroup = ({ className, ...props }: ComponentProps<'div'>) => (
  <div
    {...props}
    data-slot="field-group"
    className={cn('@container/field-group flex w-full min-w-0 flex-col gap-6', className)}
  />
);

export const FieldLabel = ({
  className,
  htmlFor,
  ...props
}: ComponentProps<'label'> & { htmlFor: string }) => (
  <label
    {...props}
    htmlFor={htmlFor}
    data-slot="field-label"
    className={cn(
      'flex items-center gap-2 font-sans text-base leading-normal font-medium text-foreground',
      className,
    )}
  />
);

export const FieldDescription = ({ className, ...props }: ComponentProps<'p'>) => (
  <p
    {...props}
    data-slot="field-description"
    className={cn('m-0 text-sm leading-relaxed text-muted-foreground', className)}
  />
);

export const FieldError = ({
  className,
  children,
  errors,
  ...props
}: ComponentProps<'div'> & { errors?: Array<{ message?: string } | undefined> }) => {
  const messages = [...new Set(errors?.map((error) => error?.message).filter(Boolean))];
  const content =
    children ??
    (messages.length === 1 ? (
      messages[0]
    ) : messages.length > 1 ? (
      <ul className="m-0 list-disc ps-4">
        {messages.map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
    ) : null);

  if (!content) return null;

  return (
    <div
      {...props}
      role="alert"
      data-slot="field-error"
      className={cn('text-sm leading-relaxed text-destructive', className)}
    >
      {content}
    </div>
  );
};

export const FieldSet = ({ className, ...props }: ComponentProps<'fieldset'>) => (
  <fieldset
    {...props}
    data-slot="field-set"
    className={cn('m-0 flex min-w-0 flex-col gap-4 border-0 p-0', className)}
  />
);

export const FieldLegend = ({ className, ...props }: ComponentProps<'legend'>) => (
  <legend
    {...props}
    data-slot="field-legend"
    className={cn('mb-4 text-base font-semibold', className)}
  />
);

export const FieldContent = ({ className, ...props }: ComponentProps<'div'>) => (
  <div
    {...props}
    data-slot="field-content"
    className={cn('flex min-w-0 flex-1 flex-col gap-1', className)}
  />
);
