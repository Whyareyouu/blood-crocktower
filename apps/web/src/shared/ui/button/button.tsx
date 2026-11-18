import styles from './style.module.css';
import type { ComponentProps } from 'react';

export const Button = (props: ComponentProps<'button'>) => {
  return <button {...props} className={[styles.root, props.className].filter(Boolean).join(' ')} />;
};
