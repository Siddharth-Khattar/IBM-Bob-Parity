// ABOUTME: Displays a single memory as a surface-card with confidence chip, summary, and action buttons.
// ABOUTME: Supports selection via checkbox and inline curation actions (confirm, flag, dismiss).

import type { MemoryRead } from "@shared/api/generated/types.gen";
import { CheckCircle2, Flag, Trash2 } from "lucide-react";
import { useCallback } from "react";

import type { MemoryActionPayload } from "@/api/memories";
import { cn } from "@/lib/utils";

type MemoryCardProps = {
  memory: MemoryRead;
  selected: boolean;
  onSelect: (id: string, selected: boolean) => void;
  onAction: (memoryId: string, payload: MemoryActionPayload) => void;
};

const CONFIDENCE_STYLES = {
  high: { bg: "bg-success-bg", border: "border-success/20", text: "text-success" },
  medium: { bg: "bg-warning-bg", border: "border-warning/20", text: "text-warning" },
  low: { bg: "bg-danger-bg", border: "border-danger/20", text: "text-danger" },
} as const;

const DEFAULT_CONFIDENCE = CONFIDENCE_STYLES.medium;

export function MemoryCard({ memory, selected, onSelect, onAction }: MemoryCardProps) {
  const confidence =
    (memory.confidence_level in CONFIDENCE_STYLES
      ? CONFIDENCE_STYLES[memory.confidence_level as keyof typeof CONFIDENCE_STYLES]
      : null) ?? DEFAULT_CONFIDENCE;

  const handleConfirm = useCallback(() => {
    onAction(memory.id, { action: "confirm" });
  }, [memory.id, onAction]);

  const handleFlag = useCallback(() => {
    onAction(memory.id, { action: "flag" });
  }, [memory.id, onAction]);

  const handleDismiss = useCallback(() => {
    onAction(memory.id, { action: "dismiss" });
  }, [memory.id, onAction]);

  const handleCheckboxChange = useCallback(() => {
    onSelect(memory.id, !selected);
  }, [memory.id, selected, onSelect]);

  const isDismissed = memory.status === "DISMISSED";

  return (
    <div
      className={cn(
        "group relative rounded-lg border bg-surface-card p-4 shadow-card transition-shadow duration-[160ms]",
        selected ? "border-brand/40 ring-1 ring-brand/20" : "border-white/70",
        isDismissed && "opacity-50",
      )}
    >
      {/* Top row: checkbox + type badge + confidence chip */}
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={selected}
          onChange={handleCheckboxChange}
          className="mt-0.5 size-4 rounded-sm border-line-soft accent-brand"
          aria-label={`Select memory: ${memory.title}`}
        />

        <div className="flex-1 min-w-0">
          {/* Badges row */}
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-sm border border-line-soft bg-surface-2 px-2 py-0.5 font-utility text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-soft">
              {memory.memory_type}
            </span>
            {memory.subtype && (
              <span className="inline-flex items-center rounded-sm border border-line-soft bg-surface-2 px-2 py-0.5 font-utility text-[11px] font-medium text-ink-muted">
                {memory.subtype}
              </span>
            )}
            <span
              className={cn(
                "inline-flex items-center rounded-sm border px-2 py-0.5 font-utility text-[11px] font-semibold uppercase tracking-[0.08em]",
                confidence.bg,
                confidence.border,
                confidence.text,
              )}
            >
              {memory.confidence_level}
            </span>
            {memory.status !== "CANDIDATE" && (
              <span className="inline-flex items-center rounded-sm border border-brand/20 bg-brand-soft px-2 py-0.5 font-utility text-[11px] font-medium text-brand">
                {memory.status.toLowerCase()}
              </span>
            )}
          </div>

          {/* Title */}
          <h3 className="text-[14px] font-semibold leading-snug text-ink">{memory.title}</h3>

          {/* Summary */}
          <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink-soft">
            {memory.summary}
          </p>

          {/* Agent + date footer */}
          <div className="mt-2 flex items-center gap-2 text-[11px] text-ink-muted">
            <span className="font-utility uppercase tracking-[0.08em]">{memory.agent_type}</span>
            <span aria-hidden="true">&middot;</span>
            <time dateTime={memory.created_at}>
              {new Date(memory.created_at).toLocaleDateString()}
            </time>
          </div>
        </div>
      </div>

      {/* Hover action buttons */}
      <div className="absolute right-3 top-3 flex gap-1 opacity-0 transition-opacity duration-[160ms] group-hover:opacity-100">
        <button
          type="button"
          onClick={handleConfirm}
          className="rounded-md p-1.5 text-ink-muted transition-colors duration-[160ms] hover:bg-success-bg hover:text-success"
          title="Confirm"
          aria-label="Confirm memory"
        >
          <CheckCircle2 className="size-4" />
        </button>
        <button
          type="button"
          onClick={handleFlag}
          className="rounded-md p-1.5 text-ink-muted transition-colors duration-[160ms] hover:bg-warning-bg hover:text-warning"
          title="Flag for review"
          aria-label="Flag memory"
        >
          <Flag className="size-4" />
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          className="rounded-md p-1.5 text-ink-muted transition-colors duration-[160ms] hover:bg-danger-bg hover:text-danger"
          title="Dismiss"
          aria-label="Dismiss memory"
        >
          <Trash2 className="size-4" />
        </button>
      </div>
    </div>
  );
}
