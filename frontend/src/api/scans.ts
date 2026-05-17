// ABOUTME: API adapter for scan endpoints: creation, snapshot retrieval, and retry of failed source types.
// ABOUTME: Wraps generated SDK calls with structured ApiError and logger integration.

import {
  createScan as createScanSdk,
  getScanSnapshot as getScanSnapshotSdk,
  getSourceCapabilities as getSourceCapabilitiesSdk,
  retryFailedScan as retryFailedScanSdk,
} from "@shared/api/generated/sdk.gen";
import type {
  ScanCreate,
  ScanRead,
  ScanSnapshotRead,
  SourceCapabilitiesRead,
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

export async function createScan(payload: ScanCreate): Promise<ScanRead> {
  try {
    const result = await createScanSdk({ body: payload });
    return result.data as ScanRead;
  } catch (error: unknown) {
    logger.error("createScan failed", { repositoryUrl: payload.repository_url });
    throw new ApiError("Failed to create scan", extractStatusCode(error), error);
  }
}

export async function getSourceCapabilities(provider?: string): Promise<SourceCapabilitiesRead> {
  try {
    const result = await getSourceCapabilitiesSdk({
      query: { provider: provider ?? null },
    });
    return result.data as SourceCapabilitiesRead;
  } catch (error: unknown) {
    logger.error("getSourceCapabilities failed", { provider });
    throw new ApiError("Failed to load source capabilities", extractStatusCode(error), error);
  }
}

export async function getScanSnapshot(scanId: string): Promise<ScanSnapshotRead> {
  try {
    const result = await getScanSnapshotSdk({ path: { scan_id: scanId } });
    return result.data as ScanSnapshotRead;
  } catch (error: unknown) {
    logger.error("getScanSnapshot failed", { scanId });
    throw new ApiError("Failed to get scan snapshot", extractStatusCode(error), error);
  }
}

export async function retryFailedScan(scanId: string): Promise<ScanRead> {
  try {
    const result = await retryFailedScanSdk({ path: { scan_id: scanId } });
    return result.data as ScanRead;
  } catch (error: unknown) {
    logger.error("retryFailedScan failed", { scanId });
    throw new ApiError("Failed to retry failed scan", extractStatusCode(error), error);
  }
}
