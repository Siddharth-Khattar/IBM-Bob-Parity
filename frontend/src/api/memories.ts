// ABOUTME: API adapter for memory curation endpoints: listing, single actions, and bulk actions.
// ABOUTME: Wraps generated SDK calls with structured ApiError and logger integration.

import {
  applyMemoryAction as applyMemoryActionSdk,
  bulkApplyMemoryActions as bulkApplyMemoryActionsSdk,
  listMemories as listMemoriesSdk,
} from "@shared/api/generated/sdk.gen";
import type {
  BulkActionRequest,
  BulkActionResponse,
  ConfirmAction,
  DismissAction,
  EditAction,
  FlagAction,
  MemoryRead,
  MergeAction,
  SupersedeAction,
  UnmergeAction,
} from "@shared/api/generated/types.gen";
import { logger } from "@/lib/logger";

export class ApiError extends Error {
  readonly statusCode: number;
  readonly detail: unknown;

  constructor(message: string, statusCode: number, detail: unknown) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.detail = detail;
  }
}

function extractStatusCode(error: unknown): number {
  if (error && typeof error === "object" && "status" in error) {
    return (error as { status: number }).status;
  }
  return 0;
}

// Discriminated union covering all possible memory curation actions
export type MemoryActionPayload =
  | ({ action: "dismiss" } & DismissAction)
  | ({ action: "flag" } & FlagAction)
  | ({ action: "confirm" } & ConfirmAction)
  | ({ action: "edit" } & EditAction)
  | ({ action: "supersede" } & SupersedeAction)
  | ({ action: "merge" } & MergeAction)
  | ({ action: "unmerge" } & UnmergeAction);

export type FetchMemoriesParams = {
  scanId: string;
  confidenceLevel?: string | null;
  memoryType?: string | null;
  status?: string | null;
  search?: string | null;
  limit?: number;
  offset?: number;
};

export async function fetchMemories(params: FetchMemoriesParams): Promise<MemoryRead[]> {
  try {
    const result = await listMemoriesSdk({
      query: {
        scan_id: params.scanId,
        confidence_level: params.confidenceLevel ?? null,
        memory_type: params.memoryType ?? null,
        status: params.status ?? null,
        search: params.search ?? null,
        ...(params.limit != null ? { limit: params.limit } : {}),
        ...(params.offset != null ? { offset: params.offset } : {}),
      },
    });
    return result.data as MemoryRead[];
  } catch (error: unknown) {
    logger.error("fetchMemories failed", { scanId: params.scanId });
    throw new ApiError("Failed to fetch memories", extractStatusCode(error), error);
  }
}

export async function performAction(
  memoryId: string,
  payload: MemoryActionPayload,
): Promise<MemoryRead> {
  try {
    const result = await applyMemoryActionSdk({
      path: { memory_id: memoryId },
      body: payload,
    });
    return result.data as MemoryRead;
  } catch (error: unknown) {
    logger.error("performAction failed", { memoryId, action: payload.action });
    throw new ApiError("Failed to perform memory action", extractStatusCode(error), error);
  }
}

export async function bulkAction(
  memoryIds: string[],
  action: MemoryActionPayload,
): Promise<BulkActionResponse> {
  try {
    const body: BulkActionRequest = {
      memory_ids: memoryIds,
      action,
    };
    const result = await bulkApplyMemoryActionsSdk({ body });
    return result.data as BulkActionResponse;
  } catch (error: unknown) {
    logger.error("bulkAction failed", { memoryIds, action: action.action });
    throw new ApiError("Failed to perform bulk memory action", extractStatusCode(error), error);
  }
}
