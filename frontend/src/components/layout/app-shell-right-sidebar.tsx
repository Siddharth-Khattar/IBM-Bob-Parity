// ABOUTME: Secondary app sidebar anchored to the right; expands from a ribbon into a details panel.
// ABOUTME: Uses the same width animation as the primary sidebar while anchoring layers to the right edge.
import { Info, PanelRightClose, PanelRightOpen, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import * as React from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { isEditableKeyboardTarget } from "@/lib/keyboard";
import { cn } from "@/lib/utils";

const RIBBON_WIDTH_PX = 56;
const EXPANDED_WIDTH_PX = 280;
const RIGHT_SIDEBAR_KEYBOARD_SHORTCUT = "r";

/** Matches `AppShellTopBar` (`h-16`) so ribbon chrome aligns with workspace content below the top bar. */
const SIDEBAR_TOP_CHROME_CLASS = "h-16 shrink-0";

const SIDEBAR_SECTION_HEADING_CLASS =
  "font-utility text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted whitespace-nowrap";
const RIBBON_LAYER_WIDTH_STYLE = {
  width: RIBBON_WIDTH_PX,
  minWidth: RIBBON_WIDTH_PX,
} satisfies React.CSSProperties;
const EXPANDED_LAYER_WIDTH_STYLE = {
  width: EXPANDED_WIDTH_PX,
  minWidth: EXPANDED_WIDTH_PX,
} satisfies React.CSSProperties;
const RIBBON_NAV_BUTTON_CLASS =
  "inline-flex size-8 shrink-0 items-center justify-center rounded-xs text-ink-soft transition-colors duration-120";

export function AppShellRightSidebar() {
  const [isExpanded, setIsExpanded] = React.useState(false);

  const openSidebar = React.useCallback(() => {
    setIsExpanded(true);
  }, []);

  const closeSidebar = React.useCallback(() => {
    setIsExpanded(false);
  }, []);

  const toggleSidebar = React.useCallback(() => {
    setIsExpanded((expanded) => !expanded);
  }, []);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() === RIGHT_SIDEBAR_KEYBOARD_SHORTCUT &&
        (event.metaKey || event.ctrlKey) &&
        !isEditableKeyboardTarget(event.target)
      ) {
        event.preventDefault();
        toggleSidebar();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleSidebar]);

  return (
    <motion.aside
      aria-label="Secondary sidebar"
      initial={false}
      animate={{ width: isExpanded ? EXPANDED_WIDTH_PX : RIBBON_WIDTH_PX }}
      transition={{ type: "spring", bounce: 0, duration: 0.32 }}
      className="flex h-full min-h-0 shrink-0 flex-col overflow-hidden border-l border-line-soft bg-white/70 backdrop-blur-xl dark:bg-surface-1/80"
    >
      <div className="relative h-full min-h-0">
        <div
          aria-hidden={isExpanded}
          className={cn(
            "absolute inset-y-0 right-0 flex min-h-0 flex-col transition-opacity duration-120",
            isExpanded ? "pointer-events-none opacity-0" : "opacity-100",
          )}
          style={RIBBON_LAYER_WIDTH_STYLE}
        >
          <div className={`flex ${SIDEBAR_TOP_CHROME_CLASS} items-center justify-center`}>
            <RibbonExpandButton isInteractive={!isExpanded} onOpen={openSidebar} />
          </div>

          <div className="flex min-h-0 w-full flex-1 flex-col overflow-y-auto overscroll-contain">
            <div className="px-3 pb-2 pt-3">
              <div className="flex flex-col items-center gap-4" aria-hidden>
                <span
                  className={cn(
                    RIBBON_NAV_BUTTON_CLASS,
                    "pointer-events-none text-ink-muted opacity-60",
                  )}
                >
                  <Sparkles className="size-4 shrink-0" aria-hidden />
                </span>
                <span
                  className={cn(
                    RIBBON_NAV_BUTTON_CLASS,
                    "pointer-events-none text-ink-muted opacity-60",
                  )}
                >
                  <Info className="size-4 shrink-0" aria-hidden />
                </span>
              </div>
            </div>
          </div>
        </div>

        <div
          aria-hidden={!isExpanded}
          className={cn(
            "absolute inset-y-0 right-0 flex min-h-0 shrink-0 flex-col transition-opacity duration-120",
            isExpanded ? "opacity-100" : "pointer-events-none opacity-0",
          )}
          style={EXPANDED_LAYER_WIDTH_STYLE}
        >
          <header className={`flex ${SIDEBAR_TOP_CHROME_CLASS} items-center px-3`}>
            <button
              type="button"
              aria-label="Close sidebar"
              className={cn(
                "inline-flex size-9 shrink-0 items-center justify-center rounded-xs text-ink-soft transition-all duration-100 hover:bg-surface-2 hover:text-ink",
                !isExpanded && "pointer-events-none opacity-0",
              )}
              onClick={closeSidebar}
              tabIndex={isExpanded ? undefined : -1}
            >
              <PanelRightClose className="size-4" />
            </button>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 pt-3">
            <DetailsPanel headingClassName={SIDEBAR_SECTION_HEADING_CLASS} />
          </div>
        </div>
      </div>
    </motion.aside>
  );
}

function RibbonExpandButton({
  isInteractive,
  onOpen,
}: {
  isInteractive: boolean;
  onOpen: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label="Open sidebar"
          className="inline-flex size-11 items-center justify-center rounded-xs text-ink-soft transition-colors duration-120 hover:bg-surface-2 hover:text-ink"
          onClick={onOpen}
          tabIndex={isInteractive ? undefined : -1}
        >
          <PanelRightOpen className="size-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="left" sideOffset={8}>
        Open sidebar
      </TooltipContent>
    </Tooltip>
  );
}

function DetailsPanel({ headingClassName }: { headingClassName: string }) {
  return (
    <div className="space-y-5">
      <p className={headingClassName}>Details</p>

      <div className="space-y-4">
        <div className="flex items-center gap-2 overflow-hidden rounded-xs px-2 py-2 font-utility text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft">
          <Sparkles className="size-4 shrink-0 text-ink-muted" aria-hidden />
          <span className="min-w-0 truncate">Selection summary</span>
        </div>
        <div className="flex items-center gap-2 overflow-hidden rounded-xs px-2 py-2 font-utility text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft">
          <Info className="size-4 shrink-0 text-ink-muted" aria-hidden />
          <span className="min-w-0 truncate">Related links</span>
        </div>
      </div>
    </div>
  );
}
