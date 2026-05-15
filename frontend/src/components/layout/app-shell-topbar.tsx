// ABOUTME: Sticky workspace header for the app shell with title and trailing actions.
// ABOUTME: Owns route-derived metadata labels used for the title and search placeholder.
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { TopbarSearch } from "@/components/ui/topbar-search";

export type ShellRouteMetadata = {
  label: string;
  subtitle: string;
};

const itemsRouteMetadata: ShellRouteMetadata = {
  label: "Items",
  subtitle: "Manage your feature scaffolding data.",
};

const designSystemRouteMetadata: ShellRouteMetadata = {
  label: "Design System",
  subtitle: "Component and token reference.",
};

export function getRouteMetadata(pathname: string): ShellRouteMetadata {
  if (pathname.startsWith("/design-system")) {
    return designSystemRouteMetadata;
  }

  if (pathname.startsWith("/app")) {
    return itemsRouteMetadata;
  }

  return {
    label: "Workspace",
    subtitle: "Unified app shell",
  };
}

type AppShellTopBarProps = {
  metadata: ShellRouteMetadata;
  /** Optional controls before the title (e.g. overlay mode sidebar trigger). */
  leading?: ReactNode;
};

export function AppShellTopBar({ metadata, leading }: AppShellTopBarProps) {
  return (
    <header
      data-slot="app-shell-topbar"
      className="glass-bar z-20 flex h-16 shrink-0 items-center justify-between gap-4 px-6"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {leading}
        <AppShellTopBarTitle metadata={metadata} />
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <TopbarSearch visible placeholder={`Search ${metadata.label.toLowerCase()}...`} />
        <ThemeToggle />
        <button type="button" className="btn-primary btn-as-sm">
          Book a demo
        </button>
      </div>
    </header>
  );
}

function AppShellTopBarTitle({ metadata }: { metadata: ShellRouteMetadata }) {
  return (
    <div className="min-w-0">
      <p className="font-utility text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
        Parity
      </p>
      <p className="truncate font-body text-sm font-medium text-ink">{metadata.subtitle}</p>
    </div>
  );
}
