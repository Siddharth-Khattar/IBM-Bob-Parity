// ABOUTME: Public barrel for the sidebar primitive set and related shell exports.
// ABOUTME: Re-exports split implementation modules so imports stay on `@/components/ui/sidebar`.

export { SidebarProvider, useSidebar } from "@/components/ui/sidebar/sidebar-context";
export {
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar/sidebar-menu";
export {
  Sidebar,
  SidebarInset,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar/sidebar-root";
export {
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
} from "@/components/ui/sidebar/sidebar-sections";
export { SidebarUserProfile } from "@/components/ui/sidebar/sidebar-user-profile";
export type { TopbarSearchProps } from "@/components/ui/topbar-search";
export { TopbarSearch } from "@/components/ui/topbar-search";
