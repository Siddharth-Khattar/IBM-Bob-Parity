// ABOUTME: Primary sidebar shell with mobile drawer and desktop floating overlay behavior.
// ABOUTME: Also exports SidebarInset workspace wrapper, rail, and trigger using sidebar context.
import { PanelLeft } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { useSidebar } from "./sidebar-context";

type SidebarProps = React.ComponentProps<"aside"> & {
  side?: "left" | "right";
  variant?: "sidebar" | "floating" | "inset";
  collapsible?: "offcanvas" | "none";
};

export const Sidebar = React.forwardRef<HTMLElement, SidebarProps>(
  (
    {
      side = "left",
      variant = "sidebar",
      collapsible = "offcanvas",
      className,
      children,
      ...props
    },
    ref: React.Ref<HTMLElement>,
  ) => {
    const { isMobile, open, openMobile, setOpenMobile, toggleSidebar } = useSidebar();

    // Mobile: slide-in drawer.
    if (isMobile) {
      if (collapsible === "none") {
        return (
          <aside
            ref={ref}
            data-slot="sidebar"
            data-mobile="true"
            data-side={side}
            data-variant={variant}
            data-state="expanded"
            className={cn(
              "sidebar-glass relative flex h-full shrink-0 flex-col text-sidebar-foreground",
              side === "left" ? "" : "order-last",
              className,
            )}
            style={{ width: "var(--sidebar-width-mobile)" }}
            {...props}
          >
            {children}
          </aside>
        );
      }

      return (
        <>
          <AnimatePresence>
            {openMobile && (
              <motion.button
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                type="button"
                aria-label="Close sidebar"
                className="fixed inset-0 z-30 md:hidden"
                style={{
                  background: "rgba(35,35,38,0.18)",
                  backdropFilter: "blur(2px)",
                  WebkitBackdropFilter: "blur(2px)",
                }}
                onClick={() => setOpenMobile(false)}
              />
            )}
          </AnimatePresence>
          <motion.aside
            ref={ref as unknown as React.Ref<HTMLElement>}
            initial={false}
            animate={{
              x: openMobile ? 0 : side === "left" ? "-100%" : "100%",
            }}
            transition={{ type: "spring", bounce: 0, duration: 0.36 }}
            data-slot="sidebar"
            data-mobile="true"
            data-side={side}
            data-variant={variant}
            data-state={openMobile ? "expanded" : "collapsed"}
            className={cn(
              "sidebar-glass fixed inset-y-0 z-40 flex shrink-0 flex-col text-sidebar-foreground md:hidden",
              side === "left" ? "left-0" : "right-0",
              className,
            )}
            style={{
              width: "var(--sidebar-width-mobile)",
              pointerEvents: openMobile ? "auto" : "none",
              willChange: "transform",
            }}
            {...(props as unknown as React.ComponentProps<typeof motion.aside>)}
          >
            {children}
          </motion.aside>
        </>
      );
    }

    // Desktop: fixed overlay that floats over the canvas.
    return (
      <>
        <AnimatePresence>
          {open && (
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              type="button"
              aria-label="Close sidebar"
              className="fixed inset-0 z-30 hidden md:block"
              style={{
                background: "rgba(35,35,38,0.15)",
                backdropFilter: "blur(2px)",
                WebkitBackdropFilter: "blur(2px)",
              }}
              onClick={toggleSidebar}
            />
          )}
        </AnimatePresence>
        <motion.aside
          ref={ref as unknown as React.Ref<HTMLElement>}
          initial={false}
          animate={{
            x: open ? 0 : side === "left" ? "-100%" : "100%",
          }}
          transition={{ type: "spring", bounce: 0, duration: 0.36 }}
          data-slot="sidebar"
          data-mobile="false"
          data-side={side}
          data-variant={variant}
          data-collapsible={collapsible}
          data-state={open ? "expanded" : "collapsed"}
          className={cn(
            "sidebar-glass fixed inset-y-0 z-40 hidden flex-col text-sidebar-foreground md:flex",
            side === "left" ? "left-0" : "right-0",
            className,
          )}
          style={{
            width: "var(--sidebar-width)",
            pointerEvents: open ? "auto" : "none",
            willChange: "transform",
          }}
          {...(props as unknown as React.ComponentProps<typeof motion.aside>)}
        >
          {children}
        </motion.aside>
      </>
    );
  },
);
Sidebar.displayName = "Sidebar";

export const SidebarRail = React.forwardRef<HTMLButtonElement, React.ComponentProps<"button">>(
  ({ className, ...props }, ref) => {
    const { toggleSidebar } = useSidebar();

    return (
      <button
        ref={ref}
        type="button"
        aria-label="Toggle sidebar"
        data-slot="sidebar-rail"
        className={cn(
          "absolute top-1/2 -right-2 hidden h-8 w-2 -translate-y-1/2 rounded-pill bg-sidebar-border/70 transition-colors duration-120 hover:bg-sidebar-primary/55 md:block",
          className,
        )}
        onClick={toggleSidebar}
        {...props}
      />
    );
  },
);
SidebarRail.displayName = "SidebarRail";

export const SidebarTrigger = React.forwardRef<
  HTMLButtonElement,
  Omit<React.ComponentProps<typeof Button>, "onClick"> & {
    onClick?: React.MouseEventHandler<HTMLButtonElement>;
  }
>(({ className, onClick, ...props }, ref) => {
  const { toggleSidebar } = useSidebar();

  return (
    <Button
      ref={ref}
      data-slot="sidebar-trigger"
      variant="ghost"
      size="icon-sm"
      className={cn("text-ink-soft hover:text-ink", className)}
      onClick={(event) => {
        onClick?.(event);
        toggleSidebar();
      }}
      {...props}
    >
      <PanelLeft className="size-4 rtl:rotate-180" />
      <span className="sr-only">Toggle Sidebar</span>
    </Button>
  );
});
SidebarTrigger.displayName = "SidebarTrigger";

// SidebarInset fills the full page width - the sidebar floats over it.
export const SidebarInset = React.forwardRef<HTMLDivElement, React.ComponentProps<"div">>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="sidebar-inset"
      className={cn("w-full flex-1 bg-background", className)}
      {...props}
    />
  ),
);
SidebarInset.displayName = "SidebarInset";
