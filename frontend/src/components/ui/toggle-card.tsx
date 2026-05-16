// ABOUTME: Reusable toggle card primitive with selected/unselected visual variants.
// ABOUTME: Uses cva for variant management aligned with the design system surface-card recipe.
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

import { cn } from "@/lib/utils";

const toggleCardVariants = cva(
  "relative flex flex-col items-start gap-3 rounded-lg border p-4 transition-all duration-160 cursor-pointer select-none backdrop-blur-xl",
  {
    variants: {
      selected: {
        true: "border-brand-soft-border bg-brand-soft shadow-[0_0_0_1px_rgba(34,56,204,0.12)] dark:border-brand-soft-border dark:bg-brand-soft",
        false:
          "border-white/70 bg-white/70 shadow-soft hover:-translate-y-px hover:shadow-card dark:border-white/8 dark:bg-surface-1/75",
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
