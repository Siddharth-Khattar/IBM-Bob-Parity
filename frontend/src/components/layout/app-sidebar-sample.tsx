// ABOUTME: Demonstrates a reusable app shell composed with Sidebar UI primitives.
// ABOUTME: Serves as a canonical sample for grouped navigation, active state, and sidebar inset usage.
import type { LucideIcon } from "lucide-react";
import { BarChart3, BellDot, Home, Inbox, LifeBuoy, Plus, Settings, Sparkles } from "lucide-react";

import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";

type NavigationItem = {
  label: string;
  icon: LucideIcon;
  active?: boolean;
  badge?: string;
};

const primaryNavigation: NavigationItem[] = [
  { label: "Overview", icon: Home, active: true },
  { label: "Inbox", icon: Inbox, badge: "12" },
  { label: "Reports", icon: BarChart3 },
] as const;

const supportNavigation: NavigationItem[] = [
  { label: "Alerts", icon: BellDot },
  { label: "Support", icon: LifeBuoy },
  { label: "Settings", icon: Settings },
] as const;

function AppSidebarSample() {
  return (
    <Sidebar collapsible="offcanvas" variant="inset">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton isActive className="justify-between">
              <span className="flex items-center gap-2">
                <Sparkles className="size-4 shrink-0" />
                <span className="whitespace-nowrap opacity-0 transition-none group-data-[state=expanded]/sidebar-wrapper:opacity-100 group-data-[state=expanded]/sidebar-wrapper:transition-opacity group-data-[state=expanded]/sidebar-wrapper:duration-150 group-data-[state=expanded]/sidebar-wrapper:[transition-delay:160ms]">
                  Project Template
                </span>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="whitespace-nowrap opacity-0 transition-none group-data-[state=expanded]/sidebar-wrapper:opacity-100 group-data-[state=expanded]/sidebar-wrapper:transition-opacity group-data-[state=expanded]/sidebar-wrapper:duration-150 group-data-[state=expanded]/sidebar-wrapper:[transition-delay:160ms]">
            Workspace
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {primaryNavigation.map((item) => (
                <SidebarMenuItem key={item.label}>
                  <SidebarMenuButton isActive={item.active === true}>
                    <item.icon className="size-4 shrink-0" />
                    <span className="whitespace-nowrap opacity-0 transition-none group-data-[state=expanded]/sidebar-wrapper:opacity-100 group-data-[state=expanded]/sidebar-wrapper:transition-opacity group-data-[state=expanded]/sidebar-wrapper:duration-150 group-data-[state=expanded]/sidebar-wrapper:[transition-delay:160ms]">
                      {item.label}
                    </span>
                  </SidebarMenuButton>
                  {item.badge ? (
                    <SidebarMenuBadge className="opacity-0 transition-none group-data-[state=expanded]/sidebar-wrapper:opacity-100 group-data-[state=expanded]/sidebar-wrapper:transition-opacity group-data-[state=expanded]/sidebar-wrapper:duration-150 group-data-[state=expanded]/sidebar-wrapper:[transition-delay:160ms]">
                      {item.badge}
                    </SidebarMenuBadge>
                  ) : null}
                  <SidebarMenuAction className="opacity-0 transition-none group-data-[state=expanded]/sidebar-wrapper:opacity-100 group-data-[state=expanded]/sidebar-wrapper:transition-opacity group-data-[state=expanded]/sidebar-wrapper:duration-150 group-data-[state=expanded]/sidebar-wrapper:[transition-delay:160ms]">
                    <Plus className="size-3.5" />
                    <span className="sr-only">Add to {item.label}</span>
                  </SidebarMenuAction>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="whitespace-nowrap opacity-0 transition-none group-data-[state=expanded]/sidebar-wrapper:opacity-100 group-data-[state=expanded]/sidebar-wrapper:transition-opacity group-data-[state=expanded]/sidebar-wrapper:duration-150 group-data-[state=expanded]/sidebar-wrapper:[transition-delay:160ms]">
            Preferences
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {supportNavigation.map((item) => (
                <SidebarMenuItem key={item.label}>
                  <SidebarMenuButton>
                    <item.icon className="size-4 shrink-0" />
                    <span className="whitespace-nowrap opacity-0 transition-none group-data-[state=expanded]/sidebar-wrapper:opacity-100 group-data-[state=expanded]/sidebar-wrapper:transition-opacity group-data-[state=expanded]/sidebar-wrapper:duration-150 group-data-[state=expanded]/sidebar-wrapper:[transition-delay:160ms]">
                      {item.label}
                    </span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton>
              <span className="inline-flex size-6 items-center justify-center rounded-sm bg-brand-soft text-brand">
                ST
              </span>
              <span className="whitespace-nowrap opacity-0 transition-none group-data-[state=expanded]/sidebar-wrapper:opacity-100 group-data-[state=expanded]/sidebar-wrapper:transition-opacity group-data-[state=expanded]/sidebar-wrapper:duration-150 group-data-[state=expanded]/sidebar-wrapper:[transition-delay:160ms]">
                Siddharth T.
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

export function AppSidebarSamplePreview() {
  return (
    <SidebarProvider className="h-144 overflow-hidden rounded-lg border border-line-soft bg-background shadow-soft">
      <AppSidebarSample />
      <SidebarInset className="flex flex-col bg-canvas">
        <header className="flex h-14 items-center gap-2 border-b border-line-soft bg-white/65 px-4 backdrop-blur-xl dark:bg-surface-1/75">
          <SidebarTrigger />
          <Separator orientation="vertical" className="h-4 bg-line-soft" />
          <div className="space-y-0.5">
            <p className="font-utility text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Sidebar demo
            </p>
            <p className="font-body text-sm text-ink">Composable floating sidebar shell</p>
          </div>
        </header>

        <div className="flex-1 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <article className="surface-card space-y-2 p-4">
              <p className="font-utility text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Live usage
              </p>
              <p className="font-body text-[15px] leading-relaxed text-ink-soft">
                Use cmd+b on Mac or ctrl+b on Windows to toggle the sidebar, or use the trigger in
                the content header.
              </p>
            </article>
            <article className="surface-card space-y-2 p-4">
              <p className="font-utility text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Pattern
              </p>
              <p className="font-body text-[15px] leading-relaxed text-ink-soft">
                This sample combines grouped menus, row actions, and an inset main panel for
                dashboards or operations screens.
              </p>
            </article>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
