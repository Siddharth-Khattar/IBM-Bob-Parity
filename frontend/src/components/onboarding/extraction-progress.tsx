// ABOUTME: Displays real-time extraction progress showing each agent's status and memory count.
// ABOUTME: Renders below scan completion summary during the extraction phase of the pipeline.

import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { motion } from "motion/react";

import type { AgentStatus } from "@/hooks/use-scan-stream";
import { cn } from "@/lib/utils";

type ExtractionProgressProps = {
  extractionStatus: "running" | "completed" | "failed" | null;
  extractionErrorMessage: string | null;
  agentStatuses: Record<string, AgentStatus>;
  agentMemoryCounts: Record<string, number>;
  totalMemoriesExtracted: number;
};

const AGENT_LABELS: Record<string, string> = {
  decision: "Decisions",
  rejected_approach: "Rejected Approaches",
  pattern: "Patterns",
  bug_lesson: "Bug Lessons",
  convention: "Conventions",
  risk: "Risks",
};

// Fixed ordering for consistent display regardless of event arrival order
const AGENT_ORDER = [
  "decision",
  "rejected_approach",
  "pattern",
  "bug_lesson",
  "convention",
  "risk",
];

const REVEAL_EASE = [0.22, 1, 0.36, 1] as const;

export function ExtractionProgress({
  extractionStatus,
  extractionErrorMessage,
  agentStatuses,
  agentMemoryCounts,
  totalMemoriesExtracted,
}: ExtractionProgressProps) {
  if (extractionStatus === null) return null;

  const visibleAgents = AGENT_ORDER.filter((key) => key in agentStatuses);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: REVEAL_EASE }}
      className="mt-6 rounded-lg border border-white/10 bg-surface-card p-5"
    >
      {/* Header */}
      <div className="mb-4 flex items-center gap-2">
        {extractionStatus === "running" && (
          <Loader2 className="size-4 animate-spin text-brand" aria-hidden="true" />
        )}
        {extractionStatus === "completed" && (
          <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
        )}
        {extractionStatus === "failed" && (
          <AlertTriangle className="size-4 text-danger" aria-hidden="true" />
        )}
        <p className="font-utility text-[12px] font-semibold uppercase tracking-[0.10em] text-ink-soft">
          {extractionStatus === "running" && "Extracting memories..."}
          {extractionStatus === "completed" && "Extraction complete"}
          {extractionStatus === "failed" && "Extraction failed"}
        </p>
      </div>

      {extractionStatus === "failed" && (
        <div className="rounded-md border border-danger/20 bg-danger-bg p-3 text-[13px] leading-relaxed text-danger">
          {extractionErrorMessage ??
            "Memory extraction failed. Check backend configuration and logs."}
        </div>
      )}

      {/* Agent list */}
      {extractionStatus !== "failed" && (
        <ul className="space-y-2" aria-label="Extraction agent progress">
          {visibleAgents.map((agentType) => {
            const status = agentStatuses[agentType];
            const memoryCount = agentMemoryCounts[agentType];
            const label = AGENT_LABELS[agentType] ?? agentType;

            return (
              <li
                key={agentType}
                className="flex items-center justify-between rounded-md px-3 py-2 transition-colors duration-[160ms]"
              >
                <div className="flex items-center gap-2.5">
                  {status === "running" && (
                    <Loader2 className="size-3.5 animate-spin text-ink-muted" aria-hidden="true" />
                  )}
                  {status === "completed" && (
                    <CheckCircle2 className="size-3.5 text-success" aria-hidden="true" />
                  )}
                  {status === "failed" && (
                    <span className="size-3.5 rounded-full bg-danger" aria-hidden="true" />
                  )}
                  <span
                    className={cn(
                      "text-[14px] leading-normal",
                      status === "completed" ? "text-ink" : "text-ink-soft",
                    )}
                  >
                    {label}
                  </span>
                </div>

                {status === "completed" && memoryCount !== undefined && (
                  <span className="inline-flex items-center rounded-sm border border-success/20 bg-success-bg px-2 py-0.5 font-utility text-[11px] font-medium text-success">
                    {memoryCount} {memoryCount === 1 ? "memory" : "memories"}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Summary chip when extraction is complete */}
      {extractionStatus === "completed" && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: REVEAL_EASE, delay: 0.08 }}
          className="mt-4 flex items-center justify-center"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/20 bg-brand-soft px-3 py-1 font-utility text-[12px] font-semibold text-brand">
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            {totalMemoriesExtracted} {totalMemoriesExtracted === 1 ? "memory" : "memories"}{" "}
            extracted
          </span>
        </motion.div>
      )}
    </motion.div>
  );
}
