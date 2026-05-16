// ABOUTME: API adapter for repository onboarding endpoints (probe and counts).
// ABOUTME: Wraps generated SDK calls and returns stable domain types with structured error handling.

import {
  getArtifactCounts as getArtifactCountsSdk,
  listSessionRepositories as listSessionRepositoriesSdk,
  probeRepository as probeRepositorySdk,
} from "@shared/api/generated/sdk.gen";
import type {
  ArtifactCountsRead,
  ProbeResult,
  RepositoryRead,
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

export async function probeRepository(url: string): Promise<ProbeResult> {
  try {
    const result = await probeRepositorySdk({ body: { url } });
    return result.data as ProbeResult;
  } catch (error: unknown) {
    logger.error("probeRepository failed", { url });
    throw new ApiError("Failed to probe repository", extractStatusCode(error), error);
  }
}

export async function getArtifactCounts(repositoryId: string): Promise<ArtifactCountsRead[]> {
  try {
    const result = await getArtifactCountsSdk({ path: { repository_id: repositoryId } });
    return result.data as ArtifactCountsRead[];
  } catch (error: unknown) {
    logger.error("getArtifactCounts failed", { repositoryId });
    throw new ApiError("Failed to get artifact counts", extractStatusCode(error), error);
  }
}

export async function listScanHistory(): Promise<RepositoryRead[]> {
  try {
    const result = await listSessionRepositoriesSdk();
    return (result.data as RepositoryRead[]) ?? [];
  } catch (error: unknown) {
    logger.error("listScanHistory failed", error);
    throw new ApiError("Failed to load scan history", extractStatusCode(error), error);
  }
}
