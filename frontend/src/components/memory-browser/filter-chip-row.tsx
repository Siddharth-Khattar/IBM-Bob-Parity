// ABOUTME: Displays active filter selections as dismissible chip badges.
// ABOUTME: Reads active filters from URL search params and removes them on dismiss.

import { X } from "lucide-react";
import { useSearchParams } from "react-router";

/** Filter keys that map to user-visible chip labels. */
const FILTER_LABELS: Record<string, string> = {
  type: "Type",
  status: "Status",
  confidence: "Confidence",
  sourceType: "Source",
  search: "Search",
  scanId: "Scan",
  dateFrom: "From",
  dateTo: "To",
  scope: "Scope",
};

const TRACKED_PARAMS = Object.keys(FILTER_LABELS);

export function FilterChipRow() {
  const [searchParams, setSearchParams] = useSearchParams();

  const activeFilters = TRACKED_PARAMS.filter((key) => searchParams.has(key)).map((key) => ({
    key,
    label: FILTER_LABELS[key] ?? key,
    value: searchParams.get(key) ?? "",
  }));

  if (activeFilters.length === 0) {
    return null;
  }

  function removeFilter(key: string) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete(key);
      return next;
    });
  }

  function clearAll() {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const key of TRACKED_PARAMS) {
        next.delete(key);
      }
      return next;
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {activeFilters.map((filter) => (
        <span
          key={filter.key}
          className="inline-flex items-center gap-1 rounded-sm border border-brand/30 bg-brand-soft px-2 py-0.5 font-utility text-[11px] uppercase tracking-[0.08em] text-brand"
        >
          {filter.label}: {filter.value}
          <button
            type="button"
            onClick={() => removeFilter(filter.key)}
            className="ml-0.5 rounded-sm p-0.5 transition-colors duration-[120ms] hover:bg-brand/10"
            aria-label={`Remove ${filter.label} filter`}
          >
            <X className="size-2.5" />
          </button>
        </span>
      ))}

      {activeFilters.length > 1 && (
        <button
          type="button"
          onClick={clearAll}
          className="ml-1 text-[11px] font-medium text-ink-muted transition-colors duration-[120ms] hover:text-ink"
        >
          Clear all
        </button>
      )}
    </div>
  );
}
