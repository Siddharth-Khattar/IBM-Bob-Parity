// ABOUTME: TanStack Query hooks for memory curation: listing, single actions, and bulk actions.
// ABOUTME: Implements optimistic updates with rollback on error and cache invalidation on settle.

import type { MemoryRead } from "@shared/api/generated/types.gen";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  bulkAction,
  type FetchMemoriesParams,
  fetchMemories,
  type MemoryActionPayload,
  performAction,
} from "@/api/memories";

/** Query key factory for memory-related queries. */
export const memoryKeys = {
  all: ["memories"] as const,
  list: (params: FetchMemoriesParams) => ["memories", "list", params] as const,
  detail: (id: string) => ["memories", "detail", id] as const,
};

/**
 * Fetches paginated/filtered memories for a scan.
 * Keeps data fresh while the user curates.
 */
export function useMemoriesQuery(params: FetchMemoriesParams) {
  return useQuery({
    queryKey: memoryKeys.list(params),
    queryFn: () => fetchMemories(params),
    enabled: Boolean(params.scanId),
  });
}

type ActionMutationContext = {
  previousMemories: MemoryRead[] | undefined;
  queryKey: readonly unknown[];
};

/**
 * Performs a single memory action with optimistic status update.
 * Rolls back the optimistic change on error; invalidates on settle.
 */
export function useMemoryAction(params: FetchMemoriesParams) {
  const queryClient = useQueryClient();
  const queryKey = memoryKeys.list(params);

  return useMutation<
    MemoryRead,
    Error,
    { memoryId: string; payload: MemoryActionPayload },
    ActionMutationContext
  >({
    mutationFn: ({ memoryId, payload }) => performAction(memoryId, payload),

    onMutate: async ({ memoryId, payload }) => {
      await queryClient.cancelQueries({ queryKey });
      const previousMemories = queryClient.getQueryData<MemoryRead[]>(queryKey);

      // Optimistically update the memory status in cache
      queryClient.setQueryData<MemoryRead[]>(queryKey, (old) => {
        if (!old) return old;
        return old.map((m) => {
          if (m.id !== memoryId) return m;
          return { ...m, status: deriveOptimisticStatus(payload.action) };
        });
      });

      return { previousMemories, queryKey };
    },

    onError: (_error, _variables, context) => {
      if (context?.previousMemories) {
        queryClient.setQueryData(context.queryKey, context.previousMemories);
      }
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });
}

type BulkActionMutationContext = {
  previousMemories: MemoryRead[] | undefined;
  queryKey: readonly unknown[];
};

/**
 * Performs a bulk action on multiple memories with optimistic updates.
 * Rolls back all changes on error; invalidates cache on settle.
 */
export function useBulkAction(params: FetchMemoriesParams) {
  const queryClient = useQueryClient();
  const queryKey = memoryKeys.list(params);

  return useMutation<
    Awaited<ReturnType<typeof bulkAction>>,
    Error,
    { memoryIds: string[]; payload: MemoryActionPayload },
    BulkActionMutationContext
  >({
    mutationFn: ({ memoryIds, payload }) => bulkAction(memoryIds, payload),

    onMutate: async ({ memoryIds, payload }) => {
      await queryClient.cancelQueries({ queryKey });
      const previousMemories = queryClient.getQueryData<MemoryRead[]>(queryKey);

      queryClient.setQueryData<MemoryRead[]>(queryKey, (old) => {
        if (!old) return old;
        const idSet = new Set(memoryIds);
        return old.map((m) => {
          if (!idSet.has(m.id)) return m;
          return { ...m, status: deriveOptimisticStatus(payload.action) };
        });
      });

      return { previousMemories, queryKey };
    },

    onError: (_error, _variables, context) => {
      if (context?.previousMemories) {
        queryClient.setQueryData(context.queryKey, context.previousMemories);
      }
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });
}

/** Maps an action type to its resulting optimistic status. */
function deriveOptimisticStatus(action: MemoryActionPayload["action"]): string {
  switch (action) {
    case "dismiss":
      return "dismissed";
    case "flag":
      return "flagged";
    case "confirm":
      return "confirmed";
    case "merge":
      return "dismissed";
    case "supersede":
      return "dismissed";
    case "unmerge":
      return "candidate";
    case "edit":
      return "candidate";
    default:
      return "candidate";
  }
}
