// ABOUTME: Individual timeline entry card for decisions and rejected approaches.
// ABOUTME: Supports collapsed/expanded states with animated reveal, source URLs, and evidence highlighting.

import { Ban, CheckCircle2, ExternalLink } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { TimelineEntry as TimelineEntryData } from "@/api/dashboard";
import { cn } from "@/lib/utils";

type TimelineEntryProps = {
  entry: TimelineEntryData;
  isExpanded: boolean;
  onToggle: () => void;
};

const REVEAL_EASE = [0.22, 1, 0.36, 1] as const;

export function TimelineEntry({ entry, isExpanded, onToggle }: TimelineEntryProps) {
  const isRejected = entry.memoryType === "rejected_approach";
  const Icon = isRejected ? Ban : CheckCircle2;

  return (
    <div className={cn("relative flex items-start gap-0 py-2", isRejected && "opacity-65")}>
      {/* Horizontal connector from the timeline to the entry card */}
      <div className="mt-5 h-px w-4 shrink-0 bg-line-soft" aria-hidden="true" />

      {/* Icon dot on the timeline */}
      <div className="relative z-10 mt-3 flex size-5 shrink-0 items-center justify-center rounded-full bg-canvas">
        <Icon
          className={cn("size-4", isRejected ? "text-ink-muted" : "text-success")}
          aria-hidden="true"
        />
      </div>

      {/* Connector from icon to card */}
      <div className="mt-5 h-px w-3 shrink-0 bg-line-soft" aria-hidden="true" />

      {/* Entry card */}
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isExpanded}
          className={cn(
            "w-full cursor-pointer rounded-lg border border-line-soft px-4 py-3 text-left transition-colors duration-[160ms]",
            "hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
            isExpanded ? "surface-card" : "bg-canvas",
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "text-[14px] font-semibold leading-snug text-ink",
                  isRejected && "line-through",
                )}
              >
                {isRejected ? `Rejected: ${entry.title}` : entry.title}
              </p>
              {!isExpanded && (
                <p className="mt-0.5 line-clamp-1 text-[13px] leading-relaxed text-ink-soft">
                  {entry.summary}
                </p>
              )}
            </div>
            {entry.sourceUrls.length > 0 && (
              <span className="shrink-0 rounded-sm bg-brand-soft px-1.5 py-0.5 font-utility text-[11px] font-medium text-brand">
                {entry.sourceUrls.length} {entry.sourceUrls.length === 1 ? "source" : "sources"}
              </span>
            )}
          </div>
        </button>

        {/* Expanded content */}
        <AnimatePresence initial={false}>
          {isExpanded && (
            <motion.div
              role="region"
              aria-label={`Details for ${entry.title}`}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.28, ease: REVEAL_EASE }}
              className="overflow-hidden"
            >
              <div className="rounded-b-lg border-x border-b border-line-soft px-4 pb-4 pt-3">
                {/* Summary */}
                <p className="text-[13px] leading-relaxed text-ink-soft">{entry.summary}</p>

                {/* Confidence reasoning */}
                <div className="mt-3">
                  <p className="font-utility text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                    Confidence: {entry.confidenceLevel}
                  </p>
                  <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                    {entry.confidenceReasoning}
                  </p>
                </div>

                {/* Evidence spans */}
                {entry.evidenceSpans.length > 0 && (
                  <div className="mt-3 space-y-2">
                    <p className="font-utility text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                      Evidence
                    </p>
                    {entry.evidenceSpans.map((span) => (
                      <div
                        key={`${span.fieldPath}-${String(span.startOffset)}-${String(span.endOffset)}`}
                        className="rounded-md bg-warning-bg px-3 py-2"
                      >
                        <code className="block whitespace-pre-wrap text-[12px] leading-relaxed text-ink">
                          {span.snippet}
                        </code>
                        {span.fieldPath && (
                          <p className="mt-1 font-utility text-[11px] text-ink-muted">
                            {span.fieldPath}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Source URLs */}
                {entry.sourceUrls.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    <p className="font-utility text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                      Sources
                    </p>
                    {entry.sourceUrls.map((url) => (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-[13px] text-brand underline-offset-2 transition-colors duration-[160ms] hover:underline"
                      >
                        <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{url}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
