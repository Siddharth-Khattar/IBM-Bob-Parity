// ABOUTME: Provides a shared app shell with a persistent primary sidebar and a scoped top bar.
// ABOUTME: Displacing mode uses a full-height sidebar column; the top bar only spans the main workspace.
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";

import { AppShellRightSidebar } from "@/components/layout/app-shell-right-sidebar";
import { AppShellSidebar } from "@/components/layout/app-shell-sidebar";
import { AppShellTopBar, getRouteMetadata } from "@/components/layout/app-shell-topbar";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

type AppShellProps = {
  children: ReactNode;
  sidebarVariant?: "displacing" | "overlay";
};

const overlayMenuItems = [
  { to: "/app", label: "Items" },
  { to: "/design-system", label: "Design System" },
] as const;

export function AppShell({ children, sidebarVariant = "displacing" }: AppShellProps) {
  const location = useLocation();
  const metadata = getRouteMetadata(location.pathname);

  if (sidebarVariant === "overlay") {
    return (
      <SidebarProvider
        defaultOpen={false}
        className="flex h-svh max-h-svh min-h-0 w-full flex-row overflow-hidden bg-canvas"
      >
        <Sidebar collapsible="offcanvas">
          <SidebarHeader>
            <div className="px-1 py-0.5">
              <p className="font-utility text-[11px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/60">
                Parity
              </p>
              <p className="font-utility text-[13px] font-semibold uppercase tracking-[0.08em] text-sidebar-foreground">
                Overlay Sidebar
              </p>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Navigation</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {overlayMenuItems.map((item) => (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton asChild isActive={location.pathname === item.to}>
                        <Link to={item.to}>{item.label}</Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
        </Sidebar>

        <SidebarInset className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
          <AppShellTopBar metadata={metadata} leading={<SidebarTrigger className="mr-1" />} />
          <main
            id="main-content"
            tabIndex={-1}
            className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain outline-none"
          >
            {children}
          </main>
        </SidebarInset>
      </SidebarProvider>
    );
  }

  return (
    <div
      data-slot="app-shell"
      className="flex h-svh max-h-svh min-h-0 w-full flex-row overflow-hidden bg-canvas"
    >
      <div data-slot="app-shell-sidebar-mount" className="flex h-full min-h-0 shrink-0 flex-col">
        <AppShellSidebar />
      </div>

      <div
        data-slot="app-shell-workspace"
        className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
      >
        <AppShellTopBar metadata={metadata} />
        <main
          id="main-content"
          tabIndex={-1}
          className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain bg-canvas outline-none"
        >
          {children}
        </main>
      </div>

      <div
        data-slot="app-shell-right-sidebar-mount"
        className="flex h-full min-h-0 shrink-0 flex-col"
      >
        <AppShellRightSidebar />
      </div>
    </div>
  );
}
