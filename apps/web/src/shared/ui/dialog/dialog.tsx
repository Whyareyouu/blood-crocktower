'use client';

import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { XIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@shared/lib/utils';
import type { StyledProps } from '@shared/lib/utils';
import { Button } from '../button';

export const Dialog = (props: DialogPrimitive.Root.Props) => <DialogPrimitive.Root {...props} />;

export const DialogTrigger = (props: DialogPrimitive.Trigger.Props) => (
  <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
);

export const DialogClose = (props: DialogPrimitive.Close.Props) => (
  <DialogPrimitive.Close data-slot="dialog-close" {...props} />
);

export const DialogPortal = (props: DialogPrimitive.Portal.Props) => (
  <DialogPrimitive.Portal {...props} />
);

export const DialogOverlay = ({
  className,
  ...props
}: StyledProps<DialogPrimitive.Backdrop.Props>) => (
  <DialogPrimitive.Backdrop
    {...props}
    data-slot="dialog-overlay"
    className={cn('fixed inset-0 z-20 bg-(--overlay) backdrop-blur-lg', className)}
  />
);

export const DialogContent = ({
  className,
  children,
  overlayClassName,
  showCloseButton = true,
  ...props
}: StyledProps<DialogPrimitive.Popup.Props> & {
  overlayClassName?: string;
  showCloseButton?: boolean;
}) => (
  <DialogPortal>
    <DialogOverlay className={overlayClassName} />
    <DialogPrimitive.Viewport className="fixed inset-0 z-20 grid place-items-center overflow-y-auto overscroll-contain p-4">
      <DialogPrimitive.Popup
        {...props}
        data-slot="dialog-content"
        className={cn(
          'relative box-border grid grid-cols-1 max-h-[calc(100dvh-2rem)] w-full max-w-(--dialog-max-width) min-w-0 gap-6 overflow-y-auto overscroll-contain rounded-xl border border-solid border-(--border) bg-popover p-4 sm:p-6 font-sans text-base text-popover-foreground shadow-(--shadow-dialog) [overflow-wrap:anywhere]',
          className,
        )}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            render={
              <Button type="button" variant="ghost" size="icon" className="absolute end-2 top-2" />
            }
          >
            <XIcon aria-hidden="true" />
            <span className="sr-only">Закрыть диалог</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPrimitive.Viewport>
  </DialogPortal>
);

export const DialogHeader = ({ className, ...props }: ComponentProps<'div'>) => (
  <div
    {...props}
    data-slot="dialog-header"
    className={cn('flex flex-col gap-2 pt-12 sm:pt-0 sm:pe-12', className)}
  />
);

export const DialogFooter = ({ className, ...props }: ComponentProps<'div'>) => (
  <div
    {...props}
    data-slot="dialog-footer"
    className={cn('flex flex-wrap justify-end gap-3', className)}
  />
);

export const DialogTitle = ({ className, ...props }: StyledProps<DialogPrimitive.Title.Props>) => (
  <DialogPrimitive.Title
    {...props}
    data-slot="dialog-title"
    className={cn('m-0 font-heading text-2xl leading-snug font-semibold', className)}
  />
);

export const DialogDescription = ({
  className,
  ...props
}: StyledProps<DialogPrimitive.Description.Props>) => (
  <DialogPrimitive.Description
    {...props}
    data-slot="dialog-description"
    className={cn('m-0 text-base leading-relaxed text-muted-foreground', className)}
  />
);
