import { cn } from '@shared/lib/utils';
import type { ComponentProps } from 'react';

export const Text = (props: ComponentProps<'p'>) => {
  return <p {...props} className={cn('text-muted-foreground', props.className)} />;
};
