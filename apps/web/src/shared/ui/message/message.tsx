import type { ComponentProps } from 'react';
import { cn } from '@shared/lib/utils';

// Адаптация shadcn/ui base/message, лицензия — ../SHADCN-LICENSE.md.
export const Message = ({
  className,
  align = 'start',
  ...props
}: ComponentProps<'div'> & { align?: 'start' | 'end' }) => (
  <div
    {...props}
    data-slot="message"
    data-align={align}
    className={cn(
      'group/message relative flex w-full min-w-0 data-[align=end]:flex-row-reverse',
      className,
    )}
  />
);

export const MessageContent = ({ className, ...props }: ComponentProps<'div'>) => (
  <div
    {...props}
    data-slot="message-content"
    className={cn('flex w-fit min-w-0 max-w-full flex-col wrap-break-word', className)}
  />
);

export const MessageHeader = ({ className, ...props }: ComponentProps<'div'>) => (
  <div
    {...props}
    data-slot="message-header"
    className={cn('flex min-w-0 max-w-full items-center', className)}
  />
);
