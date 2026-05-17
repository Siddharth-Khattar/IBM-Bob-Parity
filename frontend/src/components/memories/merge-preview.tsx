// ABOUTME: Side-by-side comparison view for previewing a merge between two memories.
// ABOUTME: Shows source and target with Confirm Merge / Keep Separate action buttons.

import type { MemoryRead } from "@shared/api/generated/types.gen";
import { GitMerge } from "lucide-react";
import { motion } from "motion/react";

import { cn } from "@/lib/utils";

type MergePreviewProps = {
  source: MemoryRead;
  target: MemoryRead;
  onConfirmMerge: () => void;
  onKeepSeparate: () => void;
};

const REVEAL_EASE = [0.22, 1, 0.36, 1] as const;

function MemoryPreviewPanel({ memory, label }: { memory: MemoryRead; label: string }) {
  return (
    <div className="flex-1 rounded-lg border border-line-soft bg-surface-1 p-4">
      <span className="mb-2 inline-block font-utility text-[11px] font-semibold uppercase tracking-[0.10em] text-ink-muted">
        {label}
      </span>
      <h4 className="text-[14px] font-semibold leading-snug text-ink">{memory.title}</h4>
      <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">{memory.summary}</p>
      <div className="mt-3 flex items-center gap-2">
        <span
          className={cn(
            "inline-flex items-center rounded-sm border px-2 py-0.5 font-utility text-[11px] font-semibold uppercase tracking-[0.08em]",
            memory.confidence_level === "high"
              ? "border-success/20 bg-success-bg text-success"
              : memory.confidence_level === "medium"
                ? "border-warning/20 bg-warning-bg text-warning"
                : "border-danger/20 bg-danger-bg text-danger",
          )}
        >
          {memory.confidence_level}
        </span>
        <span className="font-utility text-[11px] uppercase tracking-[0.08em] text-ink-muted">
          {memory.memory_type}
        </span>
      </div>
    </div>
  );
}

export function MergePreview({
  source,
  target,
  onConfirmMerge,
  onKeepSeparate,
}: MergePreviewProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.28, ease: REVEAL_EASE }}
      className="rounded-lg border border-brand/20 bg-brand-soft/30 p-5"
    >
      {/* Header */}
      <div className="mb-4 flex items-center gap-2">
        <GitMerge className="size-4 text-brand" aria-hidden="true" />
        <span className="font-utility text-[12px] font-semibold uppercase tracking-[0.10em] text-ink-soft">
          Merge Preview
        </span>
      </div>

      {/* Side-by-side panels */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <MemoryPreviewPanel memory={source} label="Source (will be merged)" />
        <MemoryPreviewPanel memory={target} label="Target (will remain)" />
      </div>

      {/* Actions */}
      <div className="mt-4 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onKeepSeparate}
          className="rounded-md border border-line-soft bg-white px-3 py-1.5 font-utility text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft transition-colors duration-[160ms] hover:bg-surface-2"
        >
          Keep Separate
        </button>
        <button
          type="button"
          onClick={onConfirmMerge}
          className="rounded-md bg-brand px-3 py-1.5 font-utility text-[12px] font-semibold uppercase tracking-[0.08em] text-white transition-colors duration-[160ms] hover:bg-brand-hover"
        >
          Confirm Merge
        </button>
      </div>
    </motion.div>
  );
}
