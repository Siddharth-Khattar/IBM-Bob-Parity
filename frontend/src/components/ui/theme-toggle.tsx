// ABOUTME: Shell theme control with tooltip copy plus the animated sun or moon toggler wired to next-themes.
// ABOUTME: Defers the shell chrome until mounted so labels and layout match the client without a hydration flash.

import { useEffect, useState } from "react";

import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useHtmlDarkClass } from "@/hooks/use-html-dark-class";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const [mounted, setMounted] = useState(false);
  const isDark = useHtmlDarkClass();

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div
        className={cn("size-9 shrink-0 rounded-md border border-transparent", className)}
        aria-hidden
      />
    );
  }

  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <AnimatedThemeToggler isDark={isDark} sound aria-label={label} className={className} />
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
