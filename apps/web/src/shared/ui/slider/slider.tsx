'use client';

import { Slider as Primitive } from '@base-ui/react/slider';
import { cn } from '@shared/lib/utils';
import type { Ref } from 'react';

// Адаптация shadcn/ui base/slider для одного значения, лицензия — ../SHADCN-LICENSE.md.
export const Slider = ({
  className,
  label,
  unit,
  inputRef,
  onBlur,
  ...props
}: Primitive.Root.Props<number> & {
  label: string;
  unit: string;
  inputRef?: Ref<HTMLInputElement>;
  onBlur?: Primitive.Thumb.Props['onBlur'];
}) => {
  const formatValue = (value: string) => `${value} ${unit}`;

  const renderValue = ([value]: readonly string[]) => formatValue(value);

  return (
    <Primitive.Root
      {...props}
      data-slot="slider"
      thumbAlignment="edge"
      className={cn('grid min-w-0 grid-cols-[1fr_auto] items-center gap-x-3', className)}
    >
      <Primitive.Label className="text-sm font-medium">{label}</Primitive.Label>
      <Primitive.Value className="text-sm tabular-nums">{renderValue}</Primitive.Value>
      <Primitive.Control className="relative col-span-2 flex min-h-11 w-full touch-none items-center select-none data-disabled:opacity-55">
        <Primitive.Track
          data-slot="slider-track"
          className="relative h-1.5 grow overflow-hidden rounded-full bg-input"
        >
          <Primitive.Indicator
            data-slot="slider-range"
            className="h-full rounded-full bg-primary"
          />
        </Primitive.Track>
        <Primitive.Thumb
          data-slot="slider-thumb"
          inputRef={inputRef}
          onBlur={onBlur}
          getAriaValueText={formatValue}
          className="block size-6 shrink-0 rounded-full border border-primary bg-background shadow-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring"
        />
      </Primitive.Control>
    </Primitive.Root>
  );
};
