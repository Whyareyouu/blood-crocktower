'use client';

import styles from './style.module.css';
import type { ComponentProps } from 'react';
import { useFormControl } from '../use-form-control';

export const Input = (props: ComponentProps<'input'>) => {
  const control = useFormControl(props as Parameters<typeof useFormControl>[0]);

  return (
    <input
      {...props}
      {...(control as ComponentProps<'input'>)}
      className={[styles.root, props.className].filter(Boolean).join(' ')}
    />
  );
};
