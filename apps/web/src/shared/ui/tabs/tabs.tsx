'use client';

import { Tabs as TabsPrimitive } from '@base-ui/react/tabs';
import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import { cn } from '@shared/lib/utils';
import type { StyledProps } from '@shared/lib/utils';

export const Tabs = ({
  className,
  orientation = 'horizontal',
  ...props
}: StyledProps<TabsPrimitive.Root.Props>) => (
  <TabsPrimitive.Root
    {...props}
    orientation={orientation}
    data-slot="tabs"
    className={cn(
      'group/tabs flex min-w-0 gap-4 data-[orientation=horizontal]:flex-col',
      className,
    )}
  />
);

const tabsListVariants = cva(
  'group/tabs-list flex max-w-full flex-wrap items-stretch gap-2 rounded-lg p-1 text-muted-foreground group-data-[orientation=vertical]/tabs:flex-col',
  {
    variants: {
      variant: {
        default: 'bg-muted',
        line: 'flex-nowrap rounded-none pb-0 shadow-[inset_0_-1px_var(--border)] group-data-[orientation=vertical]/tabs:pe-0 group-data-[orientation=vertical]/tabs:pb-1 group-data-[orientation=vertical]/tabs:shadow-[inset_-1px_0_var(--border)]',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export const TabsList = ({
  className,
  variant = 'default',
  ...props
}: StyledProps<TabsPrimitive.List.Props> & VariantProps<typeof tabsListVariants>) => (
  <TabsPrimitive.List
    {...props}
    data-slot="tabs-list"
    data-variant={variant}
    className={cn(tabsListVariants({ variant }), className)}
  />
);

export const TabsTrigger = ({ className, ...props }: StyledProps<TabsPrimitive.Tab.Props>) => (
  <TabsPrimitive.Tab
    {...props}
    data-slot="tabs-trigger"
    className={cn(
      'min-h-11 min-w-0 flex-1 basis-40 cursor-pointer rounded-md border-0 border-b-2 border-solid border-transparent bg-transparent px-4 py-2 font-sans text-base font-medium leading-normal text-muted-foreground whitespace-normal [overflow-wrap:anywhere] hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-55 data-active:border-ring data-active:bg-background data-active:text-foreground group-data-[variant=line]/tabs-list:rounded-none group-data-[variant=line]/tabs-list:data-active:bg-transparent',
      'group-data-[orientation=vertical]/tabs:group-data-[variant=line]/tabs-list:border-e-2 group-data-[orientation=vertical]/tabs:group-data-[variant=line]/tabs-list:border-b-0',
      className,
    )}
  />
);

export const TabsContent = ({ className, ...props }: StyledProps<TabsPrimitive.Panel.Props>) => (
  <TabsPrimitive.Panel
    {...props}
    data-slot="tabs-content"
    className={cn(
      'min-w-0 flex-1 text-base focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring',
      className,
    )}
  />
);
