// ABOUTME: API adapter for the repository overview dashboard endpoint and paginated memory browser.
// ABOUTME: Wraps the generated SDK calls and re-exports stable domain types.

import {
  getRepoOverview as getRepoOverviewSdk,
  getRepoTimeline as getRepoTimelineSdk,
  listRepoMemories as listRepoMemoriesSdk,
} from "@shared/api/generated/sdk.gen";
import type {
  MemoryRead,
  OverviewStatsRead,
  PaginatedMemoryResponse,
  SourceHealthRead,
  TimelineEntryRead,
} from "@shared/api/generated/types.gen";
import { ApiError } from "@/api/repos";
import { logger } from "@/lib/logger";

export type OverviewStats = OverviewStatsRead;
export type SourceHealth = SourceHealthRead;
export type { MemoryRead, PaginatedMemoryResponse };

export type TimelineEntry = {
  id: string;
  memoryType: string;
  title: string;
  summary: string;
  confidenceLevel: string;
  confidenceReasoning: string;
  evidenceSpans: Array<{
    snippet: string;
    fieldPath: string;
    startOffset: number;
    endOffset: number;
  }>;
  sourceUrls: string[];
  createdAt: string;
};

export type MemoryFilters = {
  type?: string | undefined;
  status?: string | undefined;
  confidence?: string | undefined;
  sourceType?: string | undefined;
  scope?: string | undefined;
  search?: string | undefined;
  scanId?: string | undefined;
  dateFrom?: string | undefined;
  dateTo?: string | undefined;
};

function extractStatusCode(error: unknown): number {
  if (error && typeof error === "object" && "status" in error) {
    return (error as { status: number }).status;
  }
  return 0;
}

export async function fetchRepoOverview(repoId: string): Promise<OverviewStats> {
  try {
    const result = await getRepoOverviewSdk({ path: { repository_id: repoId } });
    return result.data as OverviewStats;
  } catch (error: unknown) {
    logger.error("fetchRepoOverview failed", { repoId });
    throw new ApiError("Failed to fetch repository overview", extractStatusCode(error), error);
  }
}

export async function fetchRepoMemories(
  repoId: string,
  filters: MemoryFilters,
  cursor: string | null,
): Promise<PaginatedMemoryResponse> {
  try {
    const result = await listRepoMemoriesSdk({
      path: { repository_id: repoId },
      query: {
        memory_type: filters.type ?? null,
        status: filters.status ?? null,
        confidence_level: filters.confidence ?? null,
        source_type: filters.sourceType ?? null,
        scope: filters.scope ?? null,
        search: filters.search ?? null,
        scan_id: filters.scanId ?? null,
        date_from: filters.dateFrom ?? null,
        date_to: filters.dateTo ?? null,
        cursor: cursor ?? null,
      },
    });
    return result.data as PaginatedMemoryResponse;
  } catch (error: unknown) {
    logger.error("fetchRepoMemories failed", { repoId });
    throw new ApiError("Failed to fetch repository memories", extractStatusCode(error), error);
  }
}

function mapTimelineEntry(raw: TimelineEntryRead): TimelineEntry {
  return {
    id: raw.id,
    memoryType: raw.memory_type,
    title: raw.title,
    summary: raw.summary,
    confidenceLevel: raw.confidence_level,
    confidenceReasoning: raw.confidence_reasoning,
    evidenceSpans: (raw.evidence_spans ?? []).map((span) => ({
      snippet: String(span.snippet ?? ""),
      fieldPath: String(span.field_path ?? ""),
      startOffset: Number(span.start_offset ?? 0),
      endOffset: Number(span.end_offset ?? 0),
    })),
    sourceUrls: raw.source_urls,
    createdAt: raw.created_at,
  };
}

export async function fetchRepoTimeline(repoId: string): Promise<TimelineEntry[]> {
  try {
    const result = await getRepoTimelineSdk({ path: { repository_id: repoId } });
    const data = result.data as Array<TimelineEntryRead>;
    return data.map(mapTimelineEntry);
  } catch (error: unknown) {
    logger.error("fetchRepoTimeline failed", { repoId });
    throw new ApiError("Failed to fetch repository timeline", extractStatusCode(error), error);
  }
}
