// ABOUTME: Displays a list of previously scanned repositories tied to the current browser session.
// ABOUTME: Clicking an entry pre-fills the URL input and auto-triggers a new probe (D-04).

import type { RepositoryRead } from "@shared/api/generated/types.gen";
import { Clock, GitBranch } from "lucide-react";

import { cn } from "@/lib/utils";

type ScanHistoryListProps = {
  repos: RepositoryRead[];
  onSelect: (repo: RepositoryRead) => void;
  className?: string;
};

function formatRelativeTime(isoDate: string): string {
  const now = Date.now();
  const then = new Date(isoDate).getTime();
  const diffMs = now - then;
  const diffMinutes = Math.floor(diffMs / 60_000);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMinutes < 1) return "just now";
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(isoDate).toLocaleDateString();
}

function ProviderBadge({ provider }: { provider: string }) {
  const label = provider === "github" ? "GH" : "GL";
  return (
    <span
      className={cn(
        "inline-flex size-7 items-center justify-center rounded-md text-xs font-semibold",
        provider === "github"
          ? "bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900"
          : "bg-orange-600 text-white dark:bg-orange-500",
      )}
    >
      {label}
    </span>
  );
}

export function ScanHistoryList({ repos, onSelect, className }: ScanHistoryListProps) {
  if (repos.length === 0) return null;

  return (
    <section className={cn("space-y-3", className)}>
      <h3 className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Clock className="size-3.5" />
        Recent scans
      </h3>
      <div className="space-y-1.5">
        {repos.map((repo) => (
          <button
            key={repo.id}
            type="button"
            onClick={() => onSelect(repo)}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left",
              "transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            )}
          >
            <ProviderBadge provider={repo.provider} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {repo.owner}/{repo.name}
              </p>
              <p className="text-xs text-muted-foreground">{repo.url}</p>
            </div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <GitBranch className="size-3" />
              <span>{formatRelativeTime(repo.created_at)}</span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
