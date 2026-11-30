import { cn } from '@shared/lib/utils';
import type { ComponentProps } from 'react';

type Props = ComponentProps<'h2'> & {
  as?: 'h1' | 'h2' | 'h3' | 'h4';
  variant?: 'main' | 'section' | 'subsection' | 'subtitle';
  size?: 'sm' | 'md' | 'lg' | 'xl';
};

const variants = {
  main: 'my-6 font-heading text-[length:var(--text-xl)] font-semibold leading-(--line-heading) text-balance',
  section: 'm-0 font-sans text-2xl font-semibold leading-(--line-heading)',
  subsection: 'text-base',
  subtitle: 'mt-5 mb-2 text-base',
};

const sizes = {
  sm: 'text-xs',
  md: 'text-base',
  lg: 'text-2xl',
  xl: 'text-[length:var(--text-xl)]',
};

export const Title = ({
  as: Tag = 'h2',
  variant = 'section',
  size,
  className,
  ...props
}: Props) => <Tag {...props} className={cn(variants[variant], size && sizes[size], className)} />;
