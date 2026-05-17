// ABOUTME: Page component for the memory curation view, scoped to a single scan.
// ABOUTME: Extracts scanId from URL search params and renders the MemoryList orchestrator.

import { useSearchParams } from "react-router";

import { MemoryList } from "@/components/memories/memory-list";

export function MemoriesPage() {
  const [searchParams] = useSearchParams();
  const scanId = searchParams.get("scanId");

  if (!scanId) {
    return (
      <div className="flex items-center justify-center py-20 text-[14px] text-ink-muted">
        No scan selected. Please start a scan first to explore extracted memories.
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-8">
      <header className="mb-6">
        <h1 className="font-display text-[28px] font-semibold leading-tight text-ink">
          Extracted Memories
        </h1>
        <p className="mt-1 text-[14px] text-ink-soft">
          Review, confirm, or dismiss the knowledge extracted from your repository.
        </p>
      </header>

      <MemoryList scanId={scanId} />
    </div>
  );
}
