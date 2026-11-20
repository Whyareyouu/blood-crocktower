'use client';

import { Avatar as AvatarPrimitive } from '@base-ui/react/avatar';
import { cn } from '@shared/lib/utils';

// Адаптация shadcn/ui base/avatar, лицензия — ../SHADCN-LICENSE.md.
export const Avatar = ({ className, ...props }: AvatarPrimitive.Root.Props) => (
  <AvatarPrimitive.Root
    {...props}
    data-slot="avatar"
    className={cn(
      'relative flex size-8 shrink-0 overflow-hidden rounded-full select-none',
      className,
    )}
  />
);

export const AvatarImage = ({ className, ...props }: AvatarPrimitive.Image.Props) => (
  <AvatarPrimitive.Image
    {...props}
    data-slot="avatar-image"
    className={cn('aspect-square size-full object-cover', className)}
  />
);

export const AvatarFallback = ({ className, ...props }: AvatarPrimitive.Fallback.Props) => (
  <AvatarPrimitive.Fallback
    {...props}
    data-slot="avatar-fallback"
    className={cn(
      'flex size-full items-center justify-center rounded-full bg-secondary text-sm text-secondary-foreground',
      className,
    )}
  />
);
