// ABOUTME: Horizontal badge row summarizing source health per artifact type.
// ABOUTME: Each badge shows source type, artifact count, and a colored status dot.

import type { SourceHealth } from "@/api/dashboard";
import { cn } from "@/lib/utils";

type SourceHealthSummaryProps = {
  sourceHealth: SourceHealth[];
};

function statusDotColor(status: string): string {
  switch (status) {
    case "healthy":
      return "bg-success";
    case "degraded":
      return "bg-warning";
    default:
      return "bg-danger";
  }
}

export function SourceHealthSummary({ sourceHealth }: SourceHealthSummaryProps) {
  if (sourceHealth.length === 0) {
    return (
      <div className="surface-card rounded-lg border border-line-soft p-4">
        <p className="text-[13px] text-ink-muted">No source data available yet.</p>
      </div>
    );
  }

  return (
    <div className="surface-card rounded-lg border border-line-soft p-4">
      <p className="mb-3 font-utility text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
        Source Health
      </p>
      <div className="flex flex-wrap gap-2">
        {sourceHealth.map((source) => (
          <span
            key={source.source_type}
            className="inline-flex items-center gap-1.5 rounded-full border border-line-soft bg-surface-2 px-3 py-1 text-[12px] font-medium text-ink-soft"
          >
            <span
              role="img"
              className={cn("inline-block size-2 rounded-full", statusDotColor(source.status))}
              aria-label={`Status: ${source.status}`}
            />
            <span className="capitalize">{source.source_type.replace(/_/g, " ")}</span>
            <span className="text-ink-muted">{source.artifact_count}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
