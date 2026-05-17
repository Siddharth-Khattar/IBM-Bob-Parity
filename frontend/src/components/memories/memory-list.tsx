// ABOUTME: Orchestrates the memory curation list with search, filters, selection, and bulk actions.
// ABOUTME: Integrates debounced search, filter chips, MemoryCard grid, BulkToolbar, and hooks.

import type { MemoryRead } from "@shared/api/generated/types.gen";
import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { FetchMemoriesParams, MemoryActionPayload } from "@/api/memories";
import { useBulkAction, useMemoriesQuery, useMemoryAction } from "@/hooks/use-memory-actions";
import { cn } from "@/lib/utils";

import { BulkToolbar } from "./bulk-toolbar";
import { MemoryCard } from "./memory-card";
import { SearchBar } from "./search-bar";

type MemoryListProps = {
  scanId: string;
};

const CONFIDENCE_FILTERS = ["all", "high", "medium", "low"] as const;
type ConfidenceFilter = (typeof CONFIDENCE_FILTERS)[number];

const STATUS_FILTERS = ["all", "CANDIDATE", "CONFIRMED", "FLAGGED", "DISMISSED"] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

const DEBOUNCE_MS = 300;

export function MemoryList({ scanId }: MemoryListProps) {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [confidenceFilter, setConfidenceFilter] = useState<ConfidenceFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Debounce search input
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null);
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, DEBOUNCE_MS);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchInput]);

  const queryParams: FetchMemoriesParams = useMemo(
    () => ({
      scanId,
      confidenceLevel: confidenceFilter === "all" ? null : confidenceFilter,
      status: statusFilter === "all" ? null : statusFilter,
      search: debouncedSearch || null,
      limit: 100,
    }),
    [scanId, confidenceFilter, statusFilter, debouncedSearch],
  );

  const { data: memories, isLoading, isError } = useMemoriesQuery(queryParams);
  const actionMutation = useMemoryAction(queryParams);
  const bulkMutation = useBulkAction(queryParams);

  const handleSelect = useCallback((id: string, isSelected: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (isSelected) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }, []);

  const handleAction = useCallback(
    (memoryId: string, payload: MemoryActionPayload) => {
      actionMutation.mutate({ memoryId, payload });
    },
    [actionMutation],
  );

  const handleBulkConfirm = useCallback(() => {
    bulkMutation.mutate({ memoryIds: [...selectedIds], payload: { action: "confirm" } });
    setSelectedIds(new Set());
  }, [bulkMutation, selectedIds]);

  const handleBulkFlag = useCallback(() => {
    bulkMutation.mutate({ memoryIds: [...selectedIds], payload: { action: "flag" } });
    setSelectedIds(new Set());
  }, [bulkMutation, selectedIds]);

  const handleBulkDismiss = useCallback(() => {
    bulkMutation.mutate({ memoryIds: [...selectedIds], payload: { action: "dismiss" } });
    setSelectedIds(new Set());
  }, [bulkMutation, selectedIds]);

  const handleClearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  return (
    <div className="relative flex flex-col gap-4">
      {/* Search + Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchBar value={searchInput} onChange={setSearchInput} className="sm:w-72" />

        <div className="flex flex-wrap items-center gap-2">
          {/* Confidence filter chips */}
          {CONFIDENCE_FILTERS.map((level) => (
            <FilterChip
              key={level}
              label={level === "all" ? "All confidence" : level}
              active={confidenceFilter === level}
              onClick={() => setConfidenceFilter(level)}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status filter chips */}
          {STATUS_FILTERS.map((status) => (
            <FilterChip
              key={status}
              label={status === "all" ? "All status" : status.toLowerCase()}
              active={statusFilter === status}
              onClick={() => setStatusFilter(status)}
            />
          ))}
        </div>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="size-5 animate-spin text-brand" aria-hidden="true" />
          <span className="ml-2 text-[14px] text-ink-soft">Loading memories...</span>
        </div>
      )}

      {/* Error state */}
      {isError && (
        <div className="rounded-lg border border-danger/20 bg-danger-bg p-4 text-center text-[14px] text-danger">
          Failed to load memories. Please try again.
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !isError && memories?.length === 0 && (
        <div className="py-12 text-center text-[14px] text-ink-muted">
          {debouncedSearch ? "No memories match your search." : "No memories found for this scan."}
        </div>
      )}

      {/* Memory cards */}
      {memories && memories.length > 0 && (
        <div className="grid grid-cols-1 gap-3">
          {memories.map((memory: MemoryRead) => (
            <MemoryCard
              key={memory.id}
              memory={memory}
              selected={selectedIds.has(memory.id)}
              onSelect={handleSelect}
              onAction={handleAction}
            />
          ))}
        </div>
      )}

      {/* Bulk toolbar */}
      <BulkToolbar
        selectedCount={selectedIds.size}
        onConfirmAll={handleBulkConfirm}
        onFlagAll={handleBulkFlag}
        onDismissAll={handleBulkDismiss}
        onClearSelection={handleClearSelection}
      />
    </div>
  );
}

/** Small filter chip used for confidence level and status filtering. */
function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-sm border px-2 py-0.5 font-utility text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors duration-[160ms]",
        active
          ? "border-brand/30 bg-brand-soft text-brand"
          : "border-line-soft bg-surface-2 text-ink-muted hover:text-ink-soft",
      )}
    >
      {label}
    </button>
  );
}
