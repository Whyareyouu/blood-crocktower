import styles from './style.module.css';
import type { ComponentProps } from 'react';

type Props = ComponentProps<'h2'> & {
  as?: 'h1' | 'h2' | 'h3' | 'h4';
  variant?: 'main' | 'section' | 'subsection' | 'subtitle';
  size?: 'sm' | 'md' | 'lg' | 'xl';
};

export const Title = ({
  as: Tag = 'h2',
  variant = 'section',
  size,
  className,
  ...props
}: Props) => (
  <Tag
    {...props}
    className={[styles[variant], size && styles[size], className].filter(Boolean).join(' ')}
  />
);
