import styles from './style.module.css';
import NextLink from 'next/link';
import type { ComponentProps } from 'react';

export const Link = (props: ComponentProps<typeof NextLink>) => {
  return (
    <NextLink {...props} className={[styles.root, props.className].filter(Boolean).join(' ')} />
  );
};
