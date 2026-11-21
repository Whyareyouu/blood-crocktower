'use client';

import { Dialog as SheetPrimitive } from '@base-ui/react/dialog';
import { XIcon } from 'lucide-react';
import { cn } from '@shared/lib/utils';
import { Button } from '../button';

// Адаптация shadcn/ui base-nova/sheet, лицензия — ../SHADCN-LICENSE.md.
export const Sheet = (props: SheetPrimitive.Root.Props) => <SheetPrimitive.Root {...props} />;

export const SheetTrigger = (props: SheetPrimitive.Trigger.Props) => (
  <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
);

export const SheetContent = ({
  className,
  children,
  side = 'right',
  showCloseButton = true,
  closeLabel = 'Закрыть панель',
  portalContainer,
  overlayClassName,
  ...props
}: SheetPrimitive.Popup.Props & {
  side?: 'top' | 'right' | 'bottom' | 'left';
  showCloseButton?: boolean;
  closeLabel?: string;
  portalContainer?: SheetPrimitive.Portal.Props['container'];
  overlayClassName?: string;
}) => (
  <SheetPrimitive.Portal container={portalContainer}>
    <SheetPrimitive.Backdrop
      data-slot="sheet-overlay"
      className={cn(
        'fixed inset-0 z-20 bg-(--overlay) transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0',
        overlayClassName,
      )}
    />
    <SheetPrimitive.Popup
      {...props}
      data-slot="sheet-content"
      data-side={side}
      className={cn(
        'fixed z-20 box-border grid min-w-0 content-start gap-6 overflow-y-auto overscroll-contain bg-popover p-6 text-popover-foreground transition-[translate,opacity] duration-200 ease-out data-ending-style:opacity-0 data-starting-style:opacity-0',
        'data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:w-full data-[side=right]:max-w-88 data-[side=right]:data-ending-style:translate-x-10 data-[side=right]:data-starting-style:translate-x-10',
        'data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:w-full data-[side=left]:max-w-88 data-[side=left]:data-ending-style:-translate-x-10 data-[side=left]:data-starting-style:-translate-x-10',
        'data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:max-h-dvh data-[side=top]:data-ending-style:-translate-y-10 data-[side=top]:data-starting-style:-translate-y-10',
        'data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:max-h-dvh data-[side=bottom]:data-ending-style:translate-y-10 data-[side=bottom]:data-starting-style:translate-y-10',
        className,
      )}
    >
      {children}
      {showCloseButton && (
        <SheetPrimitive.Close
          data-slot="sheet-close"
          render={
            <Button type="button" variant="outline" size="icon" className="absolute end-6 top-6" />
          }
        >
          <XIcon aria-hidden="true" />
          <span className="sr-only">{closeLabel}</span>
        </SheetPrimitive.Close>
      )}
    </SheetPrimitive.Popup>
  </SheetPrimitive.Portal>
);

export const SheetTitle = ({ className, ...props }: SheetPrimitive.Title.Props) => (
  <SheetPrimitive.Title
    {...props}
    data-slot="sheet-title"
    className={cn('m-0 font-sans text-2xl leading-snug font-semibold', className)}
  />
);

export const SheetDescription = ({ className, ...props }: SheetPrimitive.Description.Props) => (
  <SheetPrimitive.Description
    {...props}
    data-slot="sheet-description"
    className={cn('m-0 leading-relaxed text-muted-foreground', className)}
  />
);
