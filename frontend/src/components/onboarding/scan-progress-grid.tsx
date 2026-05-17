// ABOUTME: Progress grid showing per-source-type scan state during active ingestion (D-14).
// ABOUTME: Cards transition waiting->fetching->done/failed; consumes ScanProgressState from useScanStream.

import type { LucideIcon } from "lucide-react";
import { AlertTriangle, CheckCircle2, CircleDashed, Loader2, MinusCircle } from "lucide-react";

import type { SourceTypeState } from "@/hooks/use-scan-stream";
import { cn } from "@/lib/utils";

export type SourceTypeProgressConfig = {
  id: string;
  label: string;
  icon: LucideIcon;
};

type ScanProgressGridProps = {
  sourceTypes: SourceTypeProgressConfig[];
  states: Record<string, SourceTypeState>;
  artifactCounts: Record<string, number>;
  expectedCounts: Record<string, number>;
  errors: Record<string, string>;
};

function truncateError(message: string | undefined, max: number = 40): string {
  if (!message) return "";
  return message.length > max ? `${message.slice(0, max)}…` : message;
}

function getCardClasses(state: SourceTypeState): string {
  switch (state) {
    case "fetching":
      return "bg-brand-soft border border-brand-soft-border";
    case "done":
    case "empty":
      return "bg-success-bg border border-success/20";
    case "failed":
    case "unsupported":
      return "bg-danger-bg border border-danger/20";
    case "skipped":
      return "bg-surface-1/70 border border-line-soft";
    default:
      return "bg-white/70 border border-white/70";
  }
}

function getEyebrow(state: SourceTypeState): { text: string; className: string } | null {
  switch (state) {
    case "fetching":
      return { text: "FETCHING", className: "text-brand/70" };
    case "done":
      return { text: "DONE", className: "text-success/70" };
    case "empty":
      return { text: "EMPTY", className: "text-success/70" };
    case "failed":
      return { text: "FAILED", className: "text-danger/70" };
    case "unsupported":
      return { text: "UNSUPPORTED", className: "text-danger/70" };
    case "skipped":
      return { text: "SKIPPED", className: "text-ink-muted" };
    default:
      return null;
  }
}

export function ScanProgressGrid({
  sourceTypes,
  states,
  artifactCounts,
  expectedCounts,
  errors,
}: ScanProgressGridProps) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {sourceTypes.map((sourceType) => {
        const state: SourceTypeState = states[sourceType.id] ?? "waiting";
        const Icon = sourceType.icon;
        const fetched = artifactCounts[sourceType.id] ?? 0;
        const expected = expectedCounts[sourceType.id] ?? 0;
        const errorMsg = errors[sourceType.id];
        const eyebrow = getEyebrow(state);

        return (
          <div
            key={sourceType.id}
            className={cn(
              "rounded-xl p-4 cursor-default transition-all duration-[280ms]",
              getCardClasses(state),
            )}
            style={
              state === "fetching"
                ? { boxShadow: "0 0 0 2px #2238CC, 0 0 0 4px rgba(34,56,204,0.16)" }
                : undefined
            }
          >
            <div className={cn(state === "waiting" && "opacity-50")}>
              {/* Eyebrow */}
              {eyebrow ? (
                <p
                  className={cn(
                    "font-utility text-[11px] font-semibold uppercase tracking-[0.10em] mb-2",
                    eyebrow.className,
                  )}
                >
                  {eyebrow.text}
                </p>
              ) : (
                <p className="sr-only">WAITING</p>
              )}

              {/* Icon */}
              <div className="mb-2">
                {state === "fetching" && (
                  <Loader2 className="size-5 animate-spin text-brand" aria-label="Loading" />
                )}
                {state === "done" && (
                  <CheckCircle2
                    className="size-5 text-success"
                    style={{ animation: "scale-in 160ms ease-out 80ms both" }}
                  />
                )}
                {state === "empty" && <CircleDashed className="size-5 text-success" />}
                {(state === "failed" || state === "unsupported") && (
                  <AlertTriangle className="size-5 text-danger" />
                )}
                {state === "skipped" && <MinusCircle className="size-5 text-ink-muted" />}
                {state === "waiting" && <Icon className="size-5 text-ink-muted" />}
              </div>

              {/* Card label */}
              <p
                className={cn(
                  "text-[14px] font-medium leading-[1.40]",
                  state === "waiting" ? "text-ink-muted" : "text-ink",
                )}
              >
                {sourceType.label}
              </p>

              {/* Artifact count */}
              <div aria-live="polite" className="mt-1">
                {state === "fetching" && (
                  <p className="font-utility text-[13px] font-semibold text-brand">
                    {fetched} / {expected} {sourceType.label}
                  </p>
                )}
                {state === "done" && (
                  <p className="font-utility text-[13px] font-semibold text-success">
                    {fetched} {sourceType.label} fetched
                  </p>
                )}
                {state === "empty" && (
                  <p className="font-utility text-[13px] font-semibold text-success">
                    No {sourceType.label} found
                  </p>
                )}
                {(state === "failed" || state === "unsupported" || state === "skipped") && (
                  <p className="font-utility text-[13px] font-semibold text-danger">
                    {fetched} {sourceType.label} fetched
                  </p>
                )}
                {state === "waiting" && (
                  <p className="font-utility text-[13px] font-semibold text-ink-muted/60">
                    ~{expected}
                  </p>
                )}
              </div>

              {/* Error message */}
              {(state === "failed" || state === "unsupported" || state === "skipped") &&
                errorMsg && (
                  <p className="mt-1 text-[13px] leading-[1.40] text-danger/80">
                    {truncateError(errorMsg)}
                  </p>
                )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
