// ABOUTME: Creates the shared TanStack Query client for server state.
// ABOUTME: Keeps query defaults predictable while product-specific APIs are added.
import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";

import { logger } from "@/lib/logger";

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      logger.error("Query failed", error, {
        queryHash: query.queryHash,
        queryKey: query.queryKey,
      });
    },
  }),
  mutationCache: new MutationCache({
    onError: (error, variables, _context, mutation) => {
      logger.error("Mutation failed", error, {
        mutationKey: mutation.options.mutationKey,
        variables,
      });
    },
  }),
  defaultOptions: {
    queries: {
      gcTime: 5 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 30 * 1000,
    },
  },
});
