// ABOUTME: Memory Browser page with multi-facet filtering, cursor pagination, and infinite scroll.
// ABOUTME: Presents all memories for a repository in a searchable, filterable card list.

import { useCallback, useEffect, useRef } from "react";
import { useParams, useSearchParams } from "react-router";

import type { MemoryFilters, MemoryRead } from "@/api/dashboard";
import { FilterBar } from "@/components/memory-browser/filter-bar";
import { FilterChipRow } from "@/components/memory-browser/filter-chip-row";
import { useRepoMemories } from "@/hooks/use-repo-memories";
import { cn } from "@/lib/utils";

const CONFIDENCE_STYLES = {
  high: { bg: "bg-success-bg", border: "border-success/20", text: "text-success" },
  medium: { bg: "bg-warning-bg", border: "border-warning/20", text: "text-warning" },
  low: { bg: "bg-danger-bg", border: "border-danger/20", text: "text-danger" },
} as const;

const DEFAULT_CONFIDENCE = CONFIDENCE_STYLES.medium;

function MemoryBrowserCard({ memory }: { memory: MemoryRead }) {
  const confidence =
    memory.confidence_level in CONFIDENCE_STYLES
      ? CONFIDENCE_STYLES[memory.confidence_level as keyof typeof CONFIDENCE_STYLES]
      : DEFAULT_CONFIDENCE;

  return (
    <div className="rounded-lg border border-white/70 bg-surface-card p-4 shadow-card transition-shadow duration-[160ms] hover:shadow-md">
      {/* Badges row */}
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center rounded-sm border border-line-soft bg-surface-2 px-2 py-0.5 font-utility text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-soft">
          {memory.memory_type}
        </span>
        {memory.subtype && (
          <span className="inline-flex items-center rounded-sm border border-line-soft bg-surface-2 px-2 py-0.5 font-utility text-[11px] font-medium text-ink-muted">
            {memory.subtype}
          </span>
        )}
        <span
          className={cn(
            "inline-flex items-center rounded-sm border px-2 py-0.5 font-utility text-[11px] font-semibold uppercase tracking-[0.08em]",
            confidence.bg,
            confidence.border,
            confidence.text,
          )}
        >
          {memory.confidence_level}
        </span>
        {memory.status !== "candidate" && (
          <span className="inline-flex items-center rounded-sm border border-brand/20 bg-brand-soft px-2 py-0.5 font-utility text-[11px] font-medium text-brand">
            {memory.status}
          </span>
        )}
      </div>

      {/* Title */}
      <h3 className="text-[14px] font-semibold leading-snug text-ink">{memory.title}</h3>

      {/* Summary */}
      <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink-soft">
        {memory.summary}
      </p>

      {/* Footer */}
      <div className="mt-2 flex items-center gap-2 text-[11px] text-ink-muted">
        <span className="font-utility uppercase tracking-[0.08em]">{memory.agent_type}</span>
        <span aria-hidden="true">&middot;</span>
        <time dateTime={memory.created_at}>{new Date(memory.created_at).toLocaleDateString()}</time>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-lg border border-white/70 bg-surface-card p-4">
      <div className="mb-2 flex gap-2">
        <div className="h-5 w-20 rounded-sm bg-surface-2" />
        <div className="h-5 w-14 rounded-sm bg-surface-2" />
      </div>
      <div className="h-4 w-3/4 rounded bg-surface-2" />
      <div className="mt-2 h-3 w-full rounded bg-surface-2" />
      <div className="mt-1 h-3 w-2/3 rounded bg-surface-2" />
    </div>
  );
}

export function MemoryBrowserPage() {
  const { repoId } = useParams<{ repoId: string }>();
  const [searchParams] = useSearchParams();
  const sentinelRef = useRef<HTMLDivElement>(null);

  // Build filter object from URL search params
  const filters: MemoryFilters = {
    type: searchParams.get("type") ?? undefined,
    status: searchParams.get("status") ?? undefined,
    confidence: searchParams.get("confidence") ?? undefined,
    sourceType: searchParams.get("sourceType") ?? undefined,
    scope: searchParams.get("scope") ?? undefined,
    search: searchParams.get("search") ?? undefined,
    scanId: searchParams.get("scanId") ?? undefined,
    dateFrom: searchParams.get("dateFrom") ?? undefined,
    dateTo: searchParams.get("dateTo") ?? undefined,
  };

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, isError } =
    useRepoMemories(repoId ?? "", filters);

  // IntersectionObserver for infinite scroll
  const handleIntersect = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      const entry = entries[0];
      if (entry?.isIntersecting && hasNextPage && !isFetchingNextPage) {
        fetchNextPage();
      }
    },
    [hasNextPage, isFetchingNextPage, fetchNextPage],
  );

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(handleIntersect, { rootMargin: "200px" });
    observer.observe(sentinel);

    return () => observer.disconnect();
  }, [handleIntersect]);

  const memories = data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-8">
      <header className="mb-6">
        <h1 className="font-display text-3xl font-bold text-ink">Memory Browser</h1>
        <p className="mt-1 text-[14px] text-ink-soft">
          Browse and filter all extracted memories for this repository.
        </p>
      </header>

      {/* Filter controls */}
      <div className="mb-4 space-y-2">
        <FilterBar />
        <FilterChipRow />
      </div>

      {/* Memory list */}
      {isLoading && (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}

      {isError && (
        <div className="flex items-center justify-center py-16 text-[14px] text-danger">
          Something went wrong loading memories. Please try again.
        </div>
      )}

      {!isLoading && !isError && memories.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <p className="text-[14px] text-ink-muted">No memories match your filters.</p>
          <p className="mt-1 text-[13px] text-ink-muted/70">
            Try broadening your search or removing some filters.
          </p>
        </div>
      )}

      {!isLoading && memories.length > 0 && (
        <div className="space-y-3">
          {memories.map((memory) => (
            <MemoryBrowserCard key={memory.id} memory={memory} />
          ))}
        </div>
      )}

      {/* Infinite scroll sentinel */}
      <div ref={sentinelRef} className="h-px" />

      {isFetchingNextPage && (
        <div className="mt-4 space-y-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}
    </div>
  );
}
