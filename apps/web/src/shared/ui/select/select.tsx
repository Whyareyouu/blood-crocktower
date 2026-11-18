'use client';

import styles from './style.module.css';
import type { ComponentProps } from 'react';
import { useFormControl } from '../use-form-control';

export const Select = (props: ComponentProps<'select'>) => {
  const control = useFormControl(props as Parameters<typeof useFormControl>[0]);

  return (
    <select
      {...props}
      {...(control as ComponentProps<'select'>)}
      className={[styles.root, props.className].filter(Boolean).join(' ')}
    />
  );
};
