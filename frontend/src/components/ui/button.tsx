import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md font-body text-[14px] font-medium whitespace-nowrap transition-all duration-160 outline-none cursor-pointer select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-brand text-white shadow-[0_1px_3px_rgba(34,56,204,0.28)] hover:bg-brand-hover hover:-translate-y-px hover:shadow-[0_8px_24px_rgba(34,56,204,0.32)] active:translate-y-0 active:bg-brand-active active:shadow-[0_1px_3px_rgba(34,56,204,0.28)] focus-visible:shadow-[0_0_0_4px_rgba(34,56,204,0.22),0_8px_24px_rgba(34,56,204,0.32)]",
        destructive:
          "bg-danger text-white hover:bg-danger/90 focus-visible:ring-[3px] focus-visible:ring-danger/20",
        outline:
          "border border-line-soft bg-white/70 shadow-soft backdrop-blur-md hover:-translate-y-px hover:border-line-strong hover:bg-white/88 hover:shadow-[0_8px_20px_rgba(35,35,38,0.07)] active:translate-y-0 focus-visible:shadow-[0_0_0_4px_rgba(34,56,204,0.2)] dark:bg-white/6 dark:border-line-soft dark:hover:bg-white/10",
        secondary:
          "border border-line-soft bg-white/70 shadow-soft backdrop-blur-md hover:-translate-y-px hover:border-line-strong hover:bg-white/88 hover:shadow-[0_8px_20px_rgba(35,35,38,0.07)] active:translate-y-0 focus-visible:shadow-[0_0_0_4px_rgba(34,56,204,0.2)] dark:bg-white/6 dark:border-line-soft dark:hover:bg-white/10",
        ghost:
          "hover:bg-surface-2 hover:text-ink focus-visible:shadow-[0_0_0_4px_rgba(34,56,204,0.2)]",
        link: "text-brand underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-5 py-2.5 has-[>svg]:px-3",
        xs: "h-6 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1 py-1.5 px-3.5 text-[13px] has-[>svg]:px-2.5",
        lg: "h-10 gap-1.5 py-3 px-8 text-[15px] font-semibold has-[>svg]:px-4",
        icon: "size-9",
        "icon-xs": "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
