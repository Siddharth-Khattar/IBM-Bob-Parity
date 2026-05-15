// ABOUTME: Sidebar navigation list primitives (menu rows, badges, nested submenus).
// ABOUTME: Composes Radix Slot for asChild patterns on menu buttons and sub-buttons.
import { Slot } from "radix-ui";
import * as React from "react";

import { cn } from "@/lib/utils";

export const SidebarMenu = React.forwardRef<HTMLUListElement, React.ComponentProps<"ul">>(
  ({ className, ...props }, ref) => (
    <ul ref={ref} data-slot="sidebar-menu" className={cn("space-y-1", className)} {...props} />
  ),
);
SidebarMenu.displayName = "SidebarMenu";

export const SidebarMenuItem = React.forwardRef<HTMLLIElement, React.ComponentProps<"li">>(
  ({ className, ...props }, ref) => (
    <li
      ref={ref}
      data-slot="sidebar-menu-item"
      className={cn("group/menu-item relative", className)}
      {...props}
    />
  ),
);
SidebarMenuItem.displayName = "SidebarMenuItem";

const sidebarMenuButtonVariants = {
  default:
    "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-sidebar-ring/35",
  outlined:
    "border border-sidebar-border bg-sidebar hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-sidebar-ring/35",
} as const;

type SidebarMenuButtonProps = React.ComponentProps<"button"> & {
  asChild?: boolean;
  isActive?: boolean;
  variant?: keyof typeof sidebarMenuButtonVariants;
};

export const SidebarMenuButton = React.forwardRef<HTMLButtonElement, SidebarMenuButtonProps>(
  (
    { className, asChild = false, isActive = false, variant = "default", children, ...props },
    ref,
  ) => {
    const Comp = asChild ? Slot.Root : "button";

    return (
      <Comp
        ref={ref}
        data-slot="sidebar-menu-button"
        data-active={isActive}
        className={cn(
          "peer/menu-button flex w-full items-center gap-2 rounded-xs px-2 py-2 text-left font-utility text-[13px] font-semibold uppercase tracking-[0.08em] text-sidebar-foreground/72 outline-none transition-all duration-120 focus-visible:ring-2 data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground data-[active=true]:shadow-soft active:scale-[0.98]",
          sidebarMenuButtonVariants[variant],
          className,
        )}
        {...props}
      >
        {children}
      </Comp>
    );
  },
);
SidebarMenuButton.displayName = "SidebarMenuButton";

export const SidebarMenuAction = React.forwardRef<
  HTMLButtonElement,
  React.ComponentProps<"button">
>(({ className, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    data-slot="sidebar-menu-action"
    className={cn(
      "absolute top-1/2 right-1 -translate-y-1/2 rounded-xs p-1 text-sidebar-foreground/55 opacity-0 transition-opacity duration-120 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:opacity-100 group-hover/menu-item:opacity-100",
      className,
    )}
    {...props}
  />
));
SidebarMenuAction.displayName = "SidebarMenuAction";

export const SidebarMenuBadge = React.forwardRef<HTMLSpanElement, React.ComponentProps<"span">>(
  ({ className, ...props }, ref) => (
    <span
      ref={ref}
      data-slot="sidebar-menu-badge"
      className={cn(
        "absolute top-1/2 right-2 -translate-y-1/2 rounded-pill bg-sidebar-accent px-1.5 py-0.5 font-utility text-[10px] font-semibold uppercase tracking-[0.08em] text-sidebar-accent-foreground",
        className,
      )}
      {...props}
    />
  ),
);
SidebarMenuBadge.displayName = "SidebarMenuBadge";

export const SidebarMenuSub = React.forwardRef<HTMLUListElement, React.ComponentProps<"ul">>(
  ({ className, ...props }, ref) => (
    <ul
      ref={ref}
      data-slot="sidebar-menu-sub"
      className={cn("mt-1 space-y-1 border-l border-sidebar-border pl-3", className)}
      {...props}
    />
  ),
);
SidebarMenuSub.displayName = "SidebarMenuSub";

export const SidebarMenuSubItem = React.forwardRef<HTMLLIElement, React.ComponentProps<"li">>(
  ({ className, ...props }, ref) => (
    <li
      ref={ref}
      data-slot="sidebar-menu-sub-item"
      className={cn("relative", className)}
      {...props}
    />
  ),
);
SidebarMenuSubItem.displayName = "SidebarMenuSubItem";

type SidebarMenuSubButtonProps = React.ComponentProps<"button"> & {
  asChild?: boolean;
  isActive?: boolean;
};

export const SidebarMenuSubButton = React.forwardRef<HTMLButtonElement, SidebarMenuSubButtonProps>(
  ({ className, asChild = false, isActive = false, ...props }, ref) => {
    const Comp = asChild ? Slot.Root : "button";

    return (
      <Comp
        ref={ref}
        data-slot="sidebar-menu-sub-button"
        data-active={isActive}
        className={cn(
          "flex w-full items-center gap-2 rounded-xs px-2 py-1.5 text-left font-utility text-[12px] font-semibold uppercase tracking-[0.08em] text-sidebar-foreground/62 transition-colors duration-120 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground",
          className,
        )}
        {...props}
      />
    );
  },
);
SidebarMenuSubButton.displayName = "SidebarMenuSubButton";

export const SidebarMenuSkeleton = React.forwardRef<HTMLDivElement, React.ComponentProps<"div">>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="sidebar-menu-skeleton"
      className={cn("h-8 w-full animate-pulse rounded-xs bg-sidebar-accent/75", className)}
      {...props}
    />
  ),
);
SidebarMenuSkeleton.displayName = "SidebarMenuSkeleton";
