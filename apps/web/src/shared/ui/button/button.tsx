'use client';

import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import { cn } from '@shared/lib/utils';
import type { StyledProps } from '@shared/lib/utils';

export const buttonVariants = cva(
  'inline-flex max-w-full items-center justify-center gap-2 rounded-lg border border-solid border-transparent bg-transparent font-sans text-base font-medium leading-normal text-foreground whitespace-normal [overflow-wrap:anywhere] cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-55 [&_svg]:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground font-semibold hover:bg-primary-hover',
        outline: 'border-input hover:bg-accent',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-muted',
        ghost: 'hover:bg-accent',
        destructive: 'border-destructive text-destructive hover:bg-accent',
        link: 'px-0 text-link underline underline-offset-4 hover:text-ring',
      },
      size: {
        default: 'min-h-11 px-4 py-2',
        sm: 'min-h-11 px-3 py-2',
        lg: 'min-h-12 px-6 py-2',
        icon: 'min-h-11 min-w-11 shrink-0 p-2',
        'icon-sm': 'min-h-11 min-w-11 shrink-0 p-2',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

type Props = StyledProps<ButtonPrimitive.Props> &
  VariantProps<typeof buttonVariants> & {
    loading?: boolean;
  };

export const Button = ({
  variant = 'link',
  size = 'default',
  loading = false,
  type = 'submit',
  disabled,
  className,
  children,
  ...props
}: Props) => {
  return (
    <ButtonPrimitive
      {...props}
      type={type}
      data-slot="button"
      disabled={disabled || loading}
      aria-busy={loading || props['aria-busy']}
      className={cn(buttonVariants({ variant, size }), className)}
    >
      {children}
    </ButtonPrimitive>
  );
};
