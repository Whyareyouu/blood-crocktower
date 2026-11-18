import styles from './style.module.css';
import type { ComponentProps } from 'react';

export const Anchor = (props: ComponentProps<'a'>) => {
  return (
    <a {...props} className={[styles.root, props.className].filter(Boolean).join(' ')}>
      {props.children}
    </a>
  );
};
