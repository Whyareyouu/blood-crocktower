import styles from './style.module.css';
import type { ComponentProps } from 'react';

export const Text = (props: ComponentProps<'p'>) => {
  return <p {...props} className={[styles.root, props.className].filter(Boolean).join(' ')} />;
};
