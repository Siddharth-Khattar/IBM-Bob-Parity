import type * as React from "react";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-12 w-full min-w-0 rounded-md border border-line-soft bg-white/70 px-3.5 font-body text-[15px] text-ink placeholder:text-ink-muted outline-none transition-all duration-120 backdrop-blur-md",
        "focus-visible:border-brand focus-visible:shadow-[0_0_0_4px_rgba(34,56,204,0.18)]",
        "aria-invalid:border-danger aria-invalid:shadow-[0_0_0_4px_rgba(180,35,24,0.12)]",
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        "dark:bg-white/6 dark:focus-visible:shadow-[0_0_0_4px_rgba(90,114,240,0.28)]",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
