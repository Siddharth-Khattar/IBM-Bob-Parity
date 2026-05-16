// ABOUTME: Displays a list of previously scanned repositories tied to the current browser session.
// ABOUTME: Clicking an entry pre-fills the URL input and auto-triggers a new probe (D-04).

import type { RepositoryRead } from "@shared/api/generated/types.gen";
import { Clock, GitBranch } from "lucide-react";

import { cn } from "@/lib/utils";

// Official GitHub icon (from GitHub's brand assets)
function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-label="GitHub">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

// Official GitLab icon (from GitLab's brand assets)
function GitLabIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-label="GitLab">
      <path d="M15.698 9.164l-.86-2.643-.002-.006-1.712-5.265a.456.456 0 00-.173-.234.436.436 0 00-.264-.09.437.437 0 00-.265.09.456.456 0 00-.173.234L10.537 6.515H5.463L3.751 1.25a.456.456 0 00-.173-.234.436.436 0 00-.264-.09.437.437 0 00-.265.09.456.456 0 00-.173.234L1.164 6.515l-.002.006-.86 2.643a.923.923 0 00.334 1.032l7.362 5.348 7.362-5.348a.923.923 0 00.334-1.032z" />
    </svg>
  );
}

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
  return (
    <div
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-md",
        provider === "github"
          ? "bg-[#24292f] text-white dark:bg-white dark:text-[#24292f]"
          : "bg-[#FC6D26] text-white",
      )}
    >
      {provider === "github" ? (
        <GitHubIcon className="size-4" />
      ) : (
        <GitLabIcon className="size-4" />
      )}
    </div>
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
