import { cn } from '@shared/lib/utils';
import NextLink from 'next/link';
import type { ComponentProps } from 'react';

export const Link = (props: ComponentProps<typeof NextLink>) => {
  return <NextLink {...props} className={cn('text-link', props.className)} />;
};
