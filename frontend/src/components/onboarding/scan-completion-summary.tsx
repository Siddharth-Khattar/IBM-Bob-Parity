// ABOUTME: Post-scan completion summary card showing total artifacts, source type results, and CTAs (D-15).
// ABOUTME: Adapts visual treatment to COMPLETED vs PARTIAL scan outcomes.

import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { motion } from "motion/react";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ScanCompletionSummaryProps = {
  totalArtifacts: number;
  succeededCount: number;
  failedCount: number;
  durationSeconds: number;
  scanStatus: "completed" | "partial" | "failed";
  failedSourceTypes: { id: string; label: string }[];
  repoId: string;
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
  repoId,
  onRetryFailed,
  isRetrying,
}: ScanCompletionSummaryProps) {
  const total = succeededCount + failedCount;
  const isPartial = scanStatus === "partial";
  const isFailed = scanStatus === "failed";

  return (
    <div className={cn("rounded-lg p-6", getCardClasses(scanStatus))}>
      {/* Split Layout: Metric Left, Status Right */}
      <div className="grid gap-6 sm:grid-cols-2">
        {/* Left Column: Icon + Metric + Duration */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: REVEAL_EASE }}
          className="flex flex-col gap-4"
        >
          {scanStatus === "completed" ? (
            <CheckCircle2
              className="size-10 text-success"
              aria-label="Scan completed successfully"
            />
          ) : (
            <AlertTriangle
              className={cn("size-10", isFailed ? "text-danger" : "text-warning")}
              aria-label={isFailed ? "Scan failed" : "Scan partially completed"}
            />
          )}
          <div>
            <p className="font-display text-[48px] font-semibold leading-[1.02] text-ink sm:text-[56px]">
              {totalArtifacts.toLocaleString()}
            </p>
            <p className="mt-1 text-[15px] leading-normal text-ink-soft">artifacts collected</p>
            <p className="mt-2 font-utility text-[13px] text-ink-muted">
              Completed in {Math.round(durationSeconds)}s
            </p>
          </div>
        </motion.div>

        {/* Right Column: Status + Failed Chips */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: REVEAL_EASE, delay: 0.08 }}
          className="flex flex-col justify-center gap-3"
        >
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-[15px] font-medium leading-[1.40]">
              <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
              <span className="text-ink">{succeededCount}</span>
              <span className="text-ink-soft">/ {total} succeeded</span>
            </p>
            {failedCount > 0 && (
              <p className="flex items-center gap-2 text-[15px] font-medium leading-[1.40]">
                <AlertTriangle className="size-4 text-danger" aria-hidden="true" />
                <span className="text-ink">{failedCount} failed</span>
              </p>
            )}
          </div>

          {/* Failed Source Chips - below status */}
          {isPartial && failedSourceTypes.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                {failedSourceTypes.map((st) => (
                  <span
                    key={st.id}
                    className="inline-flex items-center rounded-sm border border-danger/20 bg-danger-bg px-2.5 py-1 font-utility text-[13px] font-medium text-danger"
                  >
                    {st.label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      </div>

      {/* Divider before actions */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.28, ease: REVEAL_EASE, delay: 0.16 }}
        className="my-6 h-px bg-line-soft"
        aria-hidden="true"
      />

      {/* Action Row: Primary + Secondary side by side on desktop */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: REVEAL_EASE, delay: 0.16 }}
        className="flex flex-col gap-3 sm:flex-row"
      >
        <Button size="lg" className="flex-1 bg-brand hover:bg-brand-hover" asChild>
          <Link to={`/repos/${encodeURIComponent(repoId)}/overview`}>
            View Repository Dashboard
          </Link>
        </Button>
        {isPartial && (
          <Button
            size="lg"
            variant="secondary"
            onClick={onRetryFailed}
            disabled={isRetrying}
            aria-busy={isRetrying}
            aria-label="Retry failed source types"
            className="flex-1"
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
        )}
      </motion.div>
    </div>
  );
}

// Made with Bob
