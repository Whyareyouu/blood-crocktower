'use client';

import { FormProvider, useForm } from 'react-hook-form';
import type { DefaultValues, FieldValues, UseFormReturn } from 'react-hook-form';
import type { ComponentProps, SubmitEvent } from 'react';

export const Form = <T extends FieldValues = FieldValues>({
  onSubmit,
  children,
  methods: external,
  ...props
}: ComponentProps<'form'> & { methods?: UseFormReturn<T> }) => {
  const local = useForm<T>({ shouldUseNativeValidation: true });

  const methods = external ?? local;

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    const currentTarget = event.currentTarget;

    const submit = () =>
      onSubmit?.({ ...event, currentTarget, preventDefault: () => event.preventDefault() });

    return methods.handleSubmit(submit)(event);
  };

  const handleReset = () =>
    methods.reset((methods.formState.defaultValues ?? {}) as DefaultValues<T>);

  return (
    <FormProvider {...methods}>
      <form {...props} onSubmit={handleSubmit} onReset={handleReset}>
        {children}
      </form>
    </FormProvider>
  );
};
