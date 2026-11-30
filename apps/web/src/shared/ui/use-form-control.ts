'use client';
import { useFormContext } from 'react-hook-form';
import type { ChangeEvent, FocusEvent, Ref } from 'react';

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
type ControlProps = {
  name?: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number | string;
  max?: number | string;
  pattern?: string;
  onChange?: (event: ChangeEvent<Control>) => void;
  onBlur?: (event: FocusEvent<Control>) => void;
  ref?: Ref<Control>;
};

export const useFormControl = (props: ControlProps) => {
  const form = useFormContext();

  if (!form || !props.name) return props;
  const field = form.register(props.name, {
    required: props.required ? 'Заполните поле.' : false,
    ...(props.minLength !== undefined
      ? { minLength: { value: props.minLength, message: 'Слишком короткое значение.' } }
      : {}),
    ...(props.maxLength !== undefined
      ? { maxLength: { value: props.maxLength, message: 'Слишком длинное значение.' } }
      : {}),
    ...(props.pattern
      ? {
          pattern: {
            value: new RegExp(`^(?:${props.pattern})$`),
            message: 'Проверьте формат значения.',
          },
        }
      : {}),
  });

  const onChange = (event: ChangeEvent<Control>) => {
    void field.onChange(event);
    props.onChange?.(event);
  };

  const onBlur = (event: FocusEvent<Control>) => {
    void field.onBlur(event);
    props.onBlur?.(event);
  };

  const ref = (element: Control | null) => {
    field.ref(element);
    if (typeof props.ref === 'function') props.ref(element);
    else if (props.ref) {
      // oxlint-disable-next-line react/immutability -- передача DOM ref владельцу поля
      props.ref.current = element;
    }
  };

  return { ...props, ...field, onChange, onBlur, ref };
};
