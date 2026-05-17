// ABOUTME: TanStack Query hook for fetching repository timeline (decisions + rejected approaches).
// ABOUTME: Exposes a query key entry on dashboardKeys and a single useQuery wrapper.

import { useQuery } from "@tanstack/react-query";

import { fetchRepoTimeline } from "@/api/dashboard";
import { dashboardKeys } from "@/hooks/use-repo-overview";

/**
 * Fetches decision timeline entries for a repository.
 * Enabled only when a valid repoId is provided.
 */
export function useRepoTimeline(repoId: string) {
  return useQuery({
    queryKey: [...dashboardKeys.all, "timeline", repoId] as const,
    queryFn: () => fetchRepoTimeline(repoId),
    enabled: Boolean(repoId),
  });
}
