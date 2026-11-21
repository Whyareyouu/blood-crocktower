'use client';

import { Popover as PopoverPrimitive } from '@base-ui/react/popover';
import { cn } from '@shared/lib/utils';

// Адаптация shadcn/ui base/popover, лицензия в ../SHADCN-LICENSE.md.
export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverTitle = PopoverPrimitive.Title;

export const PopoverContent = ({
  className,
  side = 'bottom',
  ...props
}: PopoverPrimitive.Popup.Props & Pick<PopoverPrimitive.Positioner.Props, 'side'>) => (
  <PopoverPrimitive.Portal>
    <PopoverPrimitive.Positioner side={side} sideOffset={8} className="z-(--layer-dialog)">
      <PopoverPrimitive.Popup
        data-slot="popover-content"
        className={cn(
          'grid w-64 max-w-(--available-width) gap-2 rounded-lg border border-input bg-popover p-3 text-sm text-popover-foreground shadow-(--shadow-dialog)',
          className,
        )}
        {...props}
      />
    </PopoverPrimitive.Positioner>
  </PopoverPrimitive.Portal>
);
