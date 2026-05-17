// ABOUTME: Detail panel showing metrics for a selected extraction agent.
// ABOUTME: Renders agent name, status badge, progress bar, and memory count from scan state.

import type { ScanProgressState } from "@/hooks/use-scan-stream";
import { cn } from "@/lib/utils";

const AGENT_LABELS: Record<string, string> = {
  decision: "Decision",
  rejected_approach: "Rejected Approach",
  pattern: "Pattern",
  bug_lesson: "Bug Lesson",
  convention: "Convention",
  risk: "Risk",
};

const STATUS_BADGE_STYLES: Record<string, string> = {
  running: "bg-brand-soft text-brand border-brand-soft-border",
  completed: "bg-success-bg text-success border-success/20",
  failed: "bg-danger-bg text-danger border-danger/20",
};

type AgentDetailPanelProps = {
  agentId: string;
  scanProgress: ScanProgressState;
};

export function AgentDetailPanel({ agentId, scanProgress }: AgentDetailPanelProps) {
  const label = AGENT_LABELS[agentId] ?? agentId;
  const status = scanProgress.agentStatuses[agentId] ?? null;
  const memoryCount = scanProgress.agentMemoryCounts[agentId] ?? 0;

  const progress = status === "completed" ? 100 : status === "running" ? 50 : 0;
  const statusLabel = status ?? "queued";
  const badgeStyle = status
    ? STATUS_BADGE_STYLES[status]
    : "bg-surface-2 text-ink-soft border-line-soft";

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display text-[15px] font-semibold text-ink">{label}</h3>
        <span
          className={cn(
            "mt-1 inline-block rounded-sm border px-2 py-0.5 font-utility text-[10px] font-semibold uppercase tracking-[0.08em]",
            badgeStyle,
          )}
        >
          {statusLabel}
        </span>
      </div>

      <div>
        <p className="mb-1 font-utility text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
          Progress
        </p>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-280",
              status === "failed" ? "bg-danger" : "bg-brand",
            )}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="space-y-2">
        <MetricRow label="Memories Produced" value={String(memoryCount)} />
        <MetricRow label="Tokens Used" value="---" />
        <MetricRow label="Duration" value="---" />
      </div>
    </div>
  );
}

function MetricRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="font-utility text-[11px] text-ink-muted">{label}</span>
      <span className="font-utility text-[12px] font-medium text-ink">{value}</span>
    </div>
  );
}
