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
        "chip inline-flex size-7 items-center justify-center !px-0 !py-0 !text-[10px]",
        provider === "gitlab" && "chip-active",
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
      <h3 className="flex items-center gap-2 font-utility text-[12px] font-medium uppercase tracking-[0.08em] text-ink-soft">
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
              "flex w-full items-center gap-3 rounded-lg border border-line-soft bg-white/70 px-3 py-2.5 text-left backdrop-blur-md",
              "transition-all duration-160 hover:-translate-y-px hover:shadow-soft focus-visible:outline-none focus-visible:shadow-[0_0_0_4px_rgba(34,56,204,0.18)]",
              "dark:border-white/8 dark:bg-surface-1/75",
            )}
          >
            <ProviderBadge provider={repo.provider} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-medium text-ink">
                {repo.owner}/{repo.name}
              </p>
              <p className="truncate text-[12px] text-ink-muted">{repo.url}</p>
            </div>
            <div className="flex items-center gap-1 font-utility text-[11px] tracking-[0.08em] text-ink-muted">
              <GitBranch className="size-3" />
              <span>{formatRelativeTime(repo.created_at)}</span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
