'use client';

import styles from './style.module.css';
import type { ComponentProps } from 'react';
import { useFormControl } from '../use-form-control';

export const Textarea = (props: ComponentProps<'textarea'>) => {
  const control = useFormControl(props as Parameters<typeof useFormControl>[0]);

  return (
    <textarea
      {...props}
      {...(control as ComponentProps<'textarea'>)}
      className={[styles.root, props.className].filter(Boolean).join(' ')}
    />
  );
};
