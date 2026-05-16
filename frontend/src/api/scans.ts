// ABOUTME: API adapter for scan creation endpoint.
// ABOUTME: Wraps the generated createScan SDK call with structured error handling.

import { createScan as createScanSdk } from "@shared/api/generated/sdk.gen";
import type { ScanCreate, ScanRead } from "@shared/api/generated/types.gen";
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

export async function createScan(payload: ScanCreate): Promise<ScanRead> {
  try {
    const result = await createScanSdk({ body: payload });
    return result.data as ScanRead;
  } catch (error: unknown) {
    logger.error("createScan failed", { repositoryUrl: payload.repository_url });
    throw new ApiError("Failed to create scan", extractStatusCode(error), error);
  }
}
