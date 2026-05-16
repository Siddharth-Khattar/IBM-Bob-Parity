// ABOUTME: Reusable toggle card primitive with selected/unselected visual variants.
// ABOUTME: Uses cva for variant management and data-slot for debugging/targeting.
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

import { cn } from "@/lib/utils";

const toggleCardVariants = cva(
  "relative flex flex-col items-start gap-3 rounded-xl border p-4 transition-all cursor-pointer select-none",
  {
    variants: {
      selected: {
        true: "border-primary bg-primary/5 shadow-sm",
        false: "border-border bg-card hover:border-primary/50",
      },
    },
    defaultVariants: { selected: false },
  },
);

type ToggleCardProps = React.ComponentProps<"div"> &
  VariantProps<typeof toggleCardVariants> & {
    selected?: boolean;
  };

function ToggleCard({ className, selected = false, ...props }: ToggleCardProps) {
  return (
    <div
      data-slot="toggle-card"
      data-selected={selected}
      className={cn(toggleCardVariants({ selected, className }))}
      {...props}
    />
  );
}

export { ToggleCard, toggleCardVariants };
