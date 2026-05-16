// ABOUTME: Source type selection grid with togglable cards for each artifact source type.
// ABOUTME: All 7 types selected by default (D-09); stub types show availability badge.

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

type SourceTypeConfig = {
  id: string;
  label: string;
  icon: LucideIcon;
  isStub: boolean;
};

const SOURCE_TYPES: SourceTypeConfig[] = [
  { id: "code", label: "Code", icon: Code2, isStub: false },
  {
    id: "pull_requests",
    label: "Pull Requests",
    icon: GitPullRequest,
    isStub: false,
  },
  { id: "reviews", label: "Reviews", icon: MessageSquareText, isStub: true },
  { id: "issues", label: "Issues", icon: CircleDot, isStub: true },
  { id: "commits", label: "Commits", icon: GitCommit, isStub: false },
  { id: "wiki", label: "Wiki", icon: BookOpen, isStub: true },
  { id: "pipelines", label: "Pipelines", icon: Workflow, isStub: true },
];

type SourceTypeGridProps = {
  value: string[];
  onChange: (value: string[]) => void;
  counts?: Record<string, number | undefined>;
};

export function SourceTypeGrid({ value, onChange, counts }: SourceTypeGridProps) {
  function toggleType(id: string) {
    if (value.includes(id)) {
      onChange(value.filter((t) => t !== id));
    } else {
      onChange([...value, id]);
    }
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {SOURCE_TYPES.map((source) => {
        const Icon = source.icon;
        const isSelected = value.includes(source.id);
        const count = counts?.[source.id];

        return (
          <ToggleCard
            key={source.id}
            selected={isSelected}
            onClick={() => toggleType(source.id)}
            role="checkbox"
            aria-checked={isSelected}
            aria-label={source.label}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === " " || e.key === "Enter") {
                e.preventDefault();
                toggleType(source.id);
              }
            }}
          >
            <div
              className={cn(
                "absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-brand-hover text-white transition-all duration-160",
                isSelected ? "scale-100 opacity-100" : "scale-0 opacity-0",
              )}
            >
              <Check className="size-3.5" strokeWidth={2.5} />
            </div>
            <Icon className="size-5 text-ink/80" />
            <div className="flex flex-col gap-0.5">
              <span className="text-[14px] font-medium leading-[1.40] text-ink">
                {source.label}
              </span>
              {source.isStub && (
                <span className="font-utility text-[11px] uppercase tracking-[0.08em] text-ink-muted">
                  Coming soon
                </span>
              )}
              {count !== undefined && count > 0 && (
                <span
                  className={cn(
                    "font-utility text-[11px] tracking-[0.08em]",
                    source.isStub ? "text-ink-muted/60" : "text-ink-soft",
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
