// ABOUTME: Horizontal filter bar for the memory browser with dropdowns and debounced search.
// ABOUTME: Reads/writes filter state to URL search params so filters survive navigation.

import { Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";

import { FilterDropdown } from "@/components/memory-browser/filter-dropdown";

const MEMORY_TYPES = [
  "decision",
  "rejected_approach",
  "pattern",
  "bug_lesson",
  "convention",
  "risk",
] as const;
const STATUSES = ["candidate", "active", "dismissed", "flagged", "confirmed"] as const;
const CONFIDENCE_LEVELS = ["high", "medium", "low"] as const;
const SOURCE_TYPES = [
  "pull_request",
  "issue",
  "commit",
  "pipeline",
  "wiki",
  "documentation",
] as const;

const SEARCH_DEBOUNCE_MS = 300;

export function FilterBar() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [localSearch, setLocalSearch] = useState(searchParams.get("search") ?? "");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync local search state when URL changes externally
  useEffect(() => {
    const urlSearch = searchParams.get("search") ?? "";
    setLocalSearch(urlSearch);
  }, [searchParams]);

  const updateParam = useCallback(
    (key: string, value: string | undefined) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (value) {
          next.set(key, value);
        } else {
          next.delete(key);
        }
        return next;
      });
    },
    [setSearchParams],
  );

  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      setLocalSearch(value);

      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      debounceRef.current = setTimeout(() => {
        updateParam("search", value || undefined);
      }, SEARCH_DEBOUNCE_MS);
    },
    [updateParam],
  );

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <FilterDropdown
        label="Type"
        options={MEMORY_TYPES}
        selected={searchParams.get("type") ?? undefined}
        onSelect={(v) => updateParam("type", v)}
      />
      <FilterDropdown
        label="Status"
        options={STATUSES}
        selected={searchParams.get("status") ?? undefined}
        onSelect={(v) => updateParam("status", v)}
      />
      <FilterDropdown
        label="Confidence"
        options={CONFIDENCE_LEVELS}
        selected={searchParams.get("confidence") ?? undefined}
        onSelect={(v) => updateParam("confidence", v)}
      />
      <FilterDropdown
        label="Source"
        options={SOURCE_TYPES}
        selected={searchParams.get("sourceType") ?? undefined}
        onSelect={(v) => updateParam("sourceType", v)}
      />

      {/* Search input */}
      <div className="relative ml-auto">
        <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-muted" />
        <input
          type="text"
          value={localSearch}
          onChange={handleSearchChange}
          placeholder="Search memories..."
          className="h-8 w-56 rounded-md border border-line-soft bg-surface-card pl-8 pr-3 text-[13px] text-ink placeholder:text-ink-muted focus:border-brand/40 focus:outline-none focus:ring-1 focus:ring-brand/20"
        />
      </div>
    </div>
  );
}
