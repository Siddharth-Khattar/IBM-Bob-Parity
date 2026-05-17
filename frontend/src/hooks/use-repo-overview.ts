// ABOUTME: TanStack Query hook for fetching repository overview dashboard stats.
// ABOUTME: Exposes a query key factory and a single useQuery wrapper for the overview endpoint.

import { useQuery } from "@tanstack/react-query";

import { fetchRepoOverview } from "@/api/dashboard";

/** Query key factory for dashboard-related queries. */
export const dashboardKeys = {
  all: ["dashboard"] as const,
  overview: (repoId: string) => ["dashboard", "overview", repoId] as const,
};

/**
 * Fetches aggregated overview stats for a repository.
 * Enabled only when a valid repoId is provided.
 */
export function useRepoOverview(repoId: string) {
  return useQuery({
    queryKey: dashboardKeys.overview(repoId),
    queryFn: () => fetchRepoOverview(repoId),
    enabled: Boolean(repoId),
  });
}
