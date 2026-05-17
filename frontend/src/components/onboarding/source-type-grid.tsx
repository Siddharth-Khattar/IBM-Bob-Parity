// ABOUTME: Source type selection grid with togglable cards for each artifact source type.
// ABOUTME: Renders backend capability data so unsupported sources stay visible but disabled.

import type { SourceCapabilityRead } from "@shared/api/generated/types.gen";
import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  Check,
  CircleDot,
  Code2,
  GitCommit,
  GitPullRequest,
  MessageSquareText,
  Workflow,
} from "lucide-react";

import { ToggleCard } from "@/components/ui/toggle-card";
import { cn } from "@/lib/utils";

const SOURCE_TYPE_ICON_MAP: Record<string, LucideIcon> = {
  code: Code2,
  pull_requests: GitPullRequest,
  reviews: MessageSquareText,
  issues: CircleDot,
  commits: GitCommit,
  wiki: BookOpen,
  pipelines: Workflow,
};

type SourceTypeGridProps = {
  sources: SourceCapabilityRead[];
  value: string[];
  onChange: (value: string[]) => void;
  counts?: Record<string, number | undefined>;
};

export function SourceTypeGrid({ sources, value, onChange, counts }: SourceTypeGridProps) {
  function toggleType(id: string) {
    if (value.includes(id)) {
      onChange(value.filter((t) => t !== id));
    } else {
      onChange([...value, id]);
    }
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {sources.map((source) => {
        const Icon = SOURCE_TYPE_ICON_MAP[source.id] ?? Code2;
        const isSelected = value.includes(source.id);
        const count = counts?.[source.id];
        const isDisabled = !source.supported;

        return (
          <ToggleCard
            key={source.id}
            selected={isSelected}
            onClick={() => {
              if (!isDisabled) toggleType(source.id);
            }}
            role="checkbox"
            aria-checked={isSelected}
            aria-disabled={isDisabled}
            aria-label={source.label}
            tabIndex={isDisabled ? -1 : 0}
            onKeyDown={(e) => {
              if (isDisabled) return;
              if (e.key === " " || e.key === "Enter") {
                e.preventDefault();
                toggleType(source.id);
              }
            }}
            className={cn(
              isDisabled &&
                "cursor-not-allowed border-line-soft bg-surface-1/60 opacity-70 hover:translate-y-0 hover:shadow-soft",
            )}
          >
            <div
              className={cn(
                "absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-brand-hover text-white transition-all duration-160",
                isSelected ? "scale-100 opacity-100" : "scale-0 opacity-0",
              )}
            >
              <Check className="size-3.5" strokeWidth={2.5} />
            </div>
            <Icon className={cn("size-5", isDisabled ? "text-ink-muted" : "text-ink/80")} />
            <div className="flex flex-col gap-0.5">
              <span className="text-[14px] font-medium leading-[1.40] text-ink">
                {source.label}
              </span>
              {isDisabled && source.unsupported_reason && (
                <span className="font-utility text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                  {source.unsupported_reason}
                </span>
              )}
              {count !== undefined && count > 0 && (
                <span
                  className={cn(
                    "font-utility text-[11px] tracking-[0.08em]",
                    isDisabled ? "text-ink-muted/60" : "text-ink-soft",
                  )}
                >
                  ~{count.toLocaleString()}
                </span>
              )}
            </div>
          </ToggleCard>
        );
      })}
    </div>
  );
}
