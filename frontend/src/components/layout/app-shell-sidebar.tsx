// ABOUTME: Single-column app sidebar that expands from a narrow ribbon to a full navigation panel.
// ABOUTME: Aligns top chrome with the workspace top bar while keeping ribbon hit areas stable.
import type { LucideIcon } from "lucide-react";
import { AppWindow, BarChart3, Brain, Clock, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { motion } from "motion/react";
import * as React from "react";
import { Link, NavLink, useLocation, useParams } from "react-router";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { isEditableKeyboardTarget } from "@/lib/keyboard";
import { cn } from "@/lib/utils";

const RIBBON_WIDTH_PX = 56;
const EXPANDED_WIDTH_PX = 280;
const SIDEBAR_KEYBOARD_SHORTCUT = "b";

/** Matches `AppShellTopBar` (`h-16`) so ribbon nav aligns with workspace content below the top bar. */
const SIDEBAR_TOP_CHROME_CLASS = "h-16 shrink-0";

/** Shared with expanded panels and ribbon prelude so collapsed icons sit on the same vertical grid. */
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

type AppSidebarRouteItem = {
  to: string;
  label: string;
  icon: LucideIcon;
};

const routeItems: AppSidebarRouteItem[] = [
  { to: "/design-system", label: "Design System", icon: AppWindow },
];

const designSystemAnchors = [
  { id: "typography", label: "Typography" },
  { id: "colors", label: "Colors" },
  { id: "buttons", label: "Buttons" },
  { id: "inputs", label: "Inputs & Chips" },
  { id: "cards", label: "Cards" },
  { id: "sidebar", label: "Sidebar" },
] as const;

/** Logo mark size in the collapsed ribbon (fits inside `RibbonOpenControl`). */
const SIDEBAR_BRAND_LOGO_RIBBON_PX = 36;
/** Logo mark size in the expanded sidebar header. */
const SIDEBAR_BRAND_LOGO_EXPANDED_PX = 40;

/**
 * High-DPI raster marks from `public/brand/transparent/logo-mark-*.png` (regenerate via `bun run assets:logo`).
 * `src` / `srcSet` give the browser a sharp downscale on Retina instead of upscaling a 64px file.
 */
function BrandLogoMark({ className, sizePx }: { className?: string; sizePx: number }) {
  return (
    <img
      src="/brand/transparent/logo-mark-256.png"
      srcSet="/brand/transparent/logo-mark-128.png 128w, /brand/transparent/logo-mark-256.png 256w"
      sizes={`${sizePx}px`}
      alt=""
      width={sizePx}
      height={sizePx}
      decoding="async"
      fetchPriority="low"
      className={cn("max-h-full max-w-full shrink-0 object-contain", className)}
      style={{ width: sizePx, height: sizePx }}
      aria-hidden
    />
  );
}

export function AppShellSidebar() {
  const [isExpanded, setIsExpanded] = React.useState(false);
  const location = useLocation();
  const isDesignSystemRoute = location.pathname.startsWith("/design-system");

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
        event.key.toLowerCase() === SIDEBAR_KEYBOARD_SHORTCUT &&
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
      aria-label="Primary sidebar"
      initial={false}
      animate={{ width: isExpanded ? EXPANDED_WIDTH_PX : RIBBON_WIDTH_PX }}
      transition={{ type: "spring", bounce: 0, duration: 0.32 }}
      className="flex h-full min-h-0 shrink-0 flex-col overflow-hidden border-r border-line-soft bg-white/70 backdrop-blur-xl dark:bg-surface-1/80"
    >
      <div className="relative h-full min-h-0">
        <div
          aria-hidden={isExpanded}
          className={cn(
            "absolute inset-y-0 left-0 flex min-h-0 flex-col transition-opacity duration-120",
            isExpanded ? "pointer-events-none opacity-0" : "opacity-100",
          )}
          style={RIBBON_LAYER_WIDTH_STYLE}
        >
          <div className={`flex ${SIDEBAR_TOP_CHROME_CLASS} items-center justify-center`}>
            <RibbonOpenControl isInteractive={!isExpanded} onOpen={openSidebar} />
          </div>

          <div className="flex min-h-0 w-full flex-1 flex-col overflow-y-auto overscroll-contain">
            <div className="px-3 pb-2 pt-3">
              <nav
                aria-label={isDesignSystemRoute ? "On this page" : "Workspace navigation"}
                className="flex flex-col items-center gap-4"
              >
                {routeItems.map((item) => (
                  <IconRouteButton key={item.to} isInteractive={!isExpanded} item={item} />
                ))}
              </nav>
            </div>
          </div>

          <div className="flex shrink-0 justify-center pb-2 pt-1">
            <span className="inline-flex size-7 items-center justify-center rounded-full border border-line-soft text-[11px] font-semibold text-ink-muted">
              PT
            </span>
          </div>
        </div>

        <div
          aria-hidden={!isExpanded}
          className={cn(
            "absolute inset-y-0 left-0 flex min-h-0 shrink-0 flex-col transition-opacity duration-120",
            isExpanded ? "opacity-100" : "pointer-events-none opacity-0",
          )}
          style={EXPANDED_LAYER_WIDTH_STYLE}
        >
          <header
            className={`flex ${SIDEBAR_TOP_CHROME_CLASS} items-center justify-between gap-2 pl-[19px] pr-3`}
          >
            <div className="flex items-center gap-2">
              <BrandLogoMark sizePx={SIDEBAR_BRAND_LOGO_EXPANDED_PX} />
              <p
                className={cn(
                  "truncate font-body text-sm font-semibold text-ink transition-opacity duration-100",
                  !isExpanded && "opacity-0",
                )}
              >
                Parity
              </p>
            </div>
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
              <PanelLeftClose className="size-4" />
            </button>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 pt-3">
            {isDesignSystemRoute ? (
              <DesignSystemPanel
                headingClassName={SIDEBAR_SECTION_HEADING_CLASS}
                isInteractive={isExpanded}
              />
            ) : (
              <DefaultPanel
                headingClassName={SIDEBAR_SECTION_HEADING_CLASS}
                isInteractive={isExpanded}
              />
            )}
          </div>

          <footer className="flex shrink-0 items-center gap-2 border-t border-line-soft py-2 pl-[14px] pr-3">
            <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-line-soft text-[11px] font-semibold text-ink-muted">
              PT
            </span>
            <div
              className={cn("min-w-0 transition-opacity duration-100", !isExpanded && "opacity-0")}
            >
              <p className="truncate font-body text-xs font-medium text-ink">Template</p>
              <p className="truncate font-utility text-[10px] uppercase tracking-widest text-ink-muted">
                Workspace
              </p>
            </div>
          </footer>
        </div>
      </div>
    </motion.aside>
  );
}

function RibbonOpenControl({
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
          className="group relative inline-flex size-11 items-center justify-center rounded-xs text-ink-soft transition-colors duration-120 hover:bg-surface-2 hover:text-ink"
          onClick={onOpen}
          tabIndex={isInteractive ? undefined : -1}
        >
          <BrandLogoMark
            sizePx={SIDEBAR_BRAND_LOGO_RIBBON_PX}
            className="transition-opacity duration-120 group-hover:opacity-0"
          />
          <PanelLeftOpen className="pointer-events-none absolute size-4 opacity-0 transition-opacity duration-120 group-hover:opacity-100" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        Open sidebar
      </TooltipContent>
    </Tooltip>
  );
}

function IconRouteButton({
  isInteractive,
  item,
}: {
  isInteractive: boolean;
  item: AppSidebarRouteItem;
}) {
  /* NavLink + TooltipTrigger asChild breaks render-prop className and ref merge with Radix. */
  return (
    <NavLink
      to={item.to}
      aria-label={item.label}
      title={isInteractive ? item.label : undefined}
      tabIndex={isInteractive ? undefined : -1}
      className={({ isActive }) =>
        cn(
          RIBBON_NAV_BUTTON_CLASS,
          isActive ? "bg-brand text-white shadow-soft" : "hover:bg-surface-2 hover:text-ink",
        )
      }
    >
      <item.icon className="size-4 shrink-0" />
    </NavLink>
  );
}

function DefaultPanel({
  headingClassName,
  isInteractive,
}: {
  headingClassName: string;
  isInteractive: boolean;
}) {
  const { repoId } = useParams<{ repoId: string }>();

  const dashboardItems: AppSidebarRouteItem[] = repoId
    ? [
        { to: `/repos/${repoId}/overview`, label: "Overview", icon: BarChart3 },
        { to: `/repos/${repoId}/memories`, label: "Memories", icon: Brain },
        { to: `/repos/${repoId}/timeline`, label: "Timeline", icon: Clock },
      ]
    : [];

  return (
    <div className="space-y-5">
      {repoId ? (
        <>
          <p className={headingClassName}>Dashboard</p>

          <div className="space-y-4">
            {dashboardItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                tabIndex={isInteractive ? undefined : -1}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2 rounded-xs px-2 py-2 font-utility text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft transition-colors duration-120 hover:bg-surface-2 hover:text-ink overflow-hidden",
                    isActive && "bg-brand-soft text-brand",
                  )
                }
              >
                <item.icon className="size-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className={headingClassName}>Workspace</p>

          <div className="space-y-4">
            {routeItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                tabIndex={isInteractive ? undefined : -1}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2 rounded-xs px-2 py-2 font-utility text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft transition-colors duration-120 hover:bg-surface-2 hover:text-ink overflow-hidden",
                    isActive && "bg-brand-soft text-brand",
                  )
                }
              >
                <item.icon className="size-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            ))}
          </div>

          <p className="px-2 text-[12px] text-ink-muted">
            Select a repository to view its dashboard.
          </p>
        </>
      )}
    </div>
  );
}

function DesignSystemPanel({
  headingClassName,
  isInteractive,
}: {
  headingClassName: string;
  isInteractive: boolean;
}) {
  return (
    <div className="space-y-5">
      <p className={headingClassName}>On this page</p>

      <div className="space-y-4">
        {designSystemAnchors.map((anchor, index) => (
          <Link
            key={anchor.id}
            to={`/design-system#${anchor.id}`}
            tabIndex={isInteractive ? undefined : -1}
            className="flex items-center gap-2 overflow-hidden rounded-xs px-2 py-2 font-utility text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft transition-colors duration-120 hover:bg-surface-2 hover:text-ink"
          >
            <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-xs bg-surface-2 text-[10px] text-ink-muted">
              {index + 1}
            </span>
            <span className="truncate">{anchor.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
