// ABOUTME: Sticky bottom toolbar for batch memory curation actions when items are selected.
// ABOUTME: Slides up with AnimatePresence; offers confirm, flag, and dismiss for the selection.

import { CheckCircle2, Flag, Trash2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

type BulkToolbarProps = {
  selectedCount: number;
  onConfirmAll: () => void;
  onFlagAll: () => void;
  onDismissAll: () => void;
  onClearSelection: () => void;
};

const SLIDE_EASE = [0.22, 1, 0.36, 1] as const;

export function BulkToolbar({
  selectedCount,
  onConfirmAll,
  onFlagAll,
  onDismissAll,
  onClearSelection,
}: BulkToolbarProps) {
  return (
    <AnimatePresence>
      {selectedCount > 0 && (
        <motion.div
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "100%", opacity: 0 }}
          transition={{ duration: 0.28, ease: SLIDE_EASE }}
          className="sticky bottom-4 z-20 mx-auto flex w-fit items-center gap-3 rounded-lg border border-white/70 bg-white/90 px-4 py-2.5 shadow-card backdrop-blur-sm"
        >
          <span className="font-utility text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft">
            {selectedCount} selected
          </span>

          <div className="h-4 w-px bg-line-soft" aria-hidden="true" />

          <button
            type="button"
            onClick={onConfirmAll}
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12px] font-semibold text-success transition-colors duration-[160ms] hover:bg-success-bg"
          >
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            Confirm
          </button>

          <button
            type="button"
            onClick={onFlagAll}
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12px] font-semibold text-warning transition-colors duration-[160ms] hover:bg-warning-bg"
          >
            <Flag className="size-3.5" aria-hidden="true" />
            Flag
          </button>

          <button
            type="button"
            onClick={onDismissAll}
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12px] font-semibold text-danger transition-colors duration-[160ms] hover:bg-danger-bg"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            Dismiss
          </button>

          <div className="h-4 w-px bg-line-soft" aria-hidden="true" />

          <button
            type="button"
            onClick={onClearSelection}
            className="flex items-center gap-1 rounded-md p-1.5 text-ink-muted transition-colors duration-[160ms] hover:text-ink"
            aria-label="Clear selection"
          >
            <X className="size-3.5" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
