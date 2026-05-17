// ABOUTME: TanStack Query infinite-query hook for paginated memory browser.
// ABOUTME: Provides cursor-based pagination with automatic next-page detection.

import { useInfiniteQuery } from "@tanstack/react-query";

import { fetchRepoMemories, type MemoryFilters } from "@/api/dashboard";

/** Query key factory for memory browser queries. */
export const memoryBrowserKeys = {
  all: ["dashboard", "memories"] as const,
  list: (repoId: string, filters: MemoryFilters) =>
    ["dashboard", "memories", repoId, filters] as const,
};

/**
 * Fetches paginated memories for a repository with cursor-based infinite scroll.
 * Re-fetches when filters change since they are included in the query key.
 */
export function useRepoMemories(repoId: string, filters: MemoryFilters) {
  return useInfiniteQuery({
    queryKey: memoryBrowserKeys.list(repoId, filters),
    queryFn: ({ pageParam }) => fetchRepoMemories(repoId, filters, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.next_cursor,
    enabled: Boolean(repoId),
  });
}
