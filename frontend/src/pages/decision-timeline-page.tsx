// ABOUTME: Decision timeline page showing chronological decisions and rejected approaches.
// ABOUTME: Groups entries by month/year with date markers and scroll-reveal animation.

import { motion } from "motion/react";
import { useState } from "react";
import { useParams } from "react-router";
import type { TimelineEntry as TimelineEntryData } from "@/api/dashboard";
import { TimelineConnector } from "@/components/timeline/timeline-connector";
import { TimelineDateMarker } from "@/components/timeline/timeline-date-marker";
import { TimelineEntry } from "@/components/timeline/timeline-entry";
import { Skeleton } from "@/components/ui/skeleton";
import { useRepoTimeline } from "@/hooks/use-repo-timeline";

const REVEAL_EASE = [0.22, 1, 0.36, 1] as const;

function getMonthKey(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

type MonthGroup = {
  key: string;
  date: string;
  entries: TimelineEntryData[];
};

function groupByMonth(entries: TimelineEntryData[]): MonthGroup[] {
  const groups: MonthGroup[] = [];
  let currentKey = "";

  for (const entry of entries) {
    const key = getMonthKey(entry.createdAt);
    if (key !== currentKey) {
      currentKey = key;
      groups.push({ key, date: entry.createdAt, entries: [] });
    }
    const lastGroup = groups[groups.length - 1];
    if (lastGroup) {
      lastGroup.entries.push(entry);
    }
  }

  return groups;
}

export function DecisionTimelinePage() {
  const { repoId } = useParams<{ repoId: string }>();

  if (!repoId) {
    return (
      <div className="flex items-center justify-center py-20 text-[14px] text-ink-muted">
        No repository selected. Please select a repository to view its timeline.
      </div>
    );
  }

  return <TimelineContent repoId={repoId} />;
}

function TimelineContent({ repoId }: { repoId: string }) {
  const { data: entries, isLoading, isError } = useRepoTimeline(repoId);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  function toggleEntry(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-3xl p-8">
        <Skeleton className="mb-6 h-9 w-64" />
        <div className="space-y-4">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={`skeleton-${String(i)}`} className="h-16 w-full rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto w-full max-w-3xl p-8">
        <p className="text-[14px] text-danger">Failed to load timeline. Please try again later.</p>
      </div>
    );
  }

  if (!entries || entries.length === 0) {
    return (
      <div className="mx-auto w-full max-w-3xl p-8">
        <h1 className="font-display text-3xl font-bold text-ink">Decision Timeline</h1>
        <div className="mt-12 flex flex-col items-center text-center">
          <p className="text-[15px] font-medium text-ink-soft">No decisions found yet</p>
          <p className="mt-2 max-w-md text-[13px] leading-relaxed text-ink-muted">
            Run a scan on this repository to extract decisions and rejected approaches.
          </p>
        </div>
      </div>
    );
  }

  const monthGroups = groupByMonth(entries);

  return (
    <div className="mx-auto w-full max-w-3xl p-8">
      <h1 className="mb-8 font-display text-3xl font-bold text-ink">Decision Timeline</h1>

      <div className="relative pl-4">
        <TimelineConnector />

        {monthGroups.map((group) => (
          <div key={group.key}>
            <TimelineDateMarker date={group.date} />

            {group.entries.map((entry, idx) => (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.28,
                  ease: REVEAL_EASE,
                  delay: idx * 0.04,
                }}
              >
                <TimelineEntry
                  entry={entry}
                  isExpanded={expandedIds.has(entry.id)}
                  onToggle={() => toggleEntry(entry.id)}
                />
              </motion.div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
