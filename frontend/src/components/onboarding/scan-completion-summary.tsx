// ABOUTME: Post-scan completion summary card showing total artifacts, source type results, and CTAs (D-15).
// ABOUTME: Adapts visual treatment to COMPLETED vs PARTIAL scan outcomes.

import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { motion } from "motion/react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ScanCompletionSummaryProps = {
  totalArtifacts: number;
  succeededCount: number;
  failedCount: number;
  durationSeconds: number;
  scanStatus: "completed" | "partial" | "failed";
  failedSourceTypes: { id: string; label: string }[];
  repositoryId: string;
  onRetryFailed: () => void;
  isRetrying: boolean;
};

function getCardClasses(status: "completed" | "partial" | "failed"): string {
  switch (status) {
    case "completed":
      return "bg-success-bg border border-success/20";
    case "partial":
      return "bg-warning-bg border border-warning/20";
    case "failed":
      return "bg-danger-bg border border-danger/20";
  }
}

const REVEAL_EASE = [0.22, 1, 0.36, 1] as const;

export function ScanCompletionSummary({
  totalArtifacts,
  succeededCount,
  failedCount,
  durationSeconds,
  scanStatus,
  failedSourceTypes,
  repositoryId,
  onRetryFailed,
  isRetrying,
}: ScanCompletionSummaryProps) {
  const total = succeededCount + failedCount;
  const isPartial = scanStatus === "partial";
  const isFailed = scanStatus === "failed";

  return (
    <div className={cn("rounded-lg p-6", getCardClasses(scanStatus))}>
      {/* Status icon */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: REVEAL_EASE }}
        className="mb-4"
      >
        {scanStatus === "completed" ? (
          <CheckCircle2 className="size-8 text-success" />
        ) : (
          <AlertTriangle className={cn("size-8", isFailed ? "text-danger" : "text-warning")} />
        )}
      </motion.div>

      {/* Metric */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: REVEAL_EASE }}
      >
        <p className="font-display text-[32px] font-semibold leading-[1.08] text-ink sm:text-[44px]">
          {totalArtifacts.toLocaleString()}
        </p>
        <p className="mt-1 text-[15px] leading-[1.50] text-ink-soft">artifacts collected</p>
      </motion.div>

      {/* Stat line */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: REVEAL_EASE, delay: 0.08 }}
        className="mt-4"
      >
        <p className="text-[14px] font-medium leading-[1.40]">
          <span className="text-success">{succeededCount}</span>
          <span className="text-ink-soft"> / {total} source types succeeded</span>
          {failedCount > 0 && <span className="text-danger"> ({failedCount} failed)</span>}
        </p>
      </motion.div>

      {/* Failed source type chips (PARTIAL only) */}
      {isPartial && failedSourceTypes.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: REVEAL_EASE, delay: 0.08 }}
          className="mt-3 flex flex-wrap gap-2"
        >
          {failedSourceTypes.map((st) => (
            <span
              key={st.id}
              className="rounded bg-danger-bg/80 px-2 py-0.5 font-utility text-[13px] font-medium text-danger"
            >
              {st.label}: failed
            </span>
          ))}
        </motion.div>
      )}

      {/* Duration */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: REVEAL_EASE, delay: 0.08 }}
        className="mt-3"
      >
        <p className="font-utility text-[13px] text-ink-soft">
          Completed in {Math.round(durationSeconds)}s
        </p>
      </motion.div>

      {/* Retry Failed button (PARTIAL only) */}
      {isPartial && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: REVEAL_EASE, delay: 0.12 }}
          className="mt-4"
        >
          <Button
            variant="secondary"
            onClick={onRetryFailed}
            disabled={isRetrying}
            aria-busy={isRetrying}
            aria-label="Retry failed source types"
          >
            {isRetrying ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Retrying...
              </>
            ) : (
              <>
                <AlertTriangle className="size-4" />
                Retry Failed
              </>
            )}
          </Button>
        </motion.div>
      )}

      {/* Explore Repository CTA */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: REVEAL_EASE, delay: 0.16 }}
        className="mt-6"
      >
        <Button size="lg" className="w-full bg-brand" asChild>
          <a href={`/repos/${repositoryId}`}>Explore Repository</a>
        </Button>
      </motion.div>
    </div>
  );
}
