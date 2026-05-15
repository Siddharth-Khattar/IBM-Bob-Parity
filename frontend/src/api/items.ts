// ABOUTME: Thin adapter over the generated client. Pages import these stable names; the underlying SDK can churn freely.
import { createItemApiV1ItemsPost, listItemsApiV1ItemsGet } from "@shared/api/generated/sdk.gen";
import type { ItemRead } from "@shared/api/generated/types.gen";

export type Item = ItemRead;

export class ApiError extends Error {
  readonly detail: unknown;

  constructor(message: string, detail: unknown) {
    super(message);
    this.name = "ApiError";
    this.detail = detail;
  }
}

export async function listItems(): Promise<Item[]> {
  const { data, error } = await listItemsApiV1ItemsGet();
  if (error) {
    throw toApiError("Failed to load items", error);
  }
  return data ?? [];
}

export async function createItem(payload: { name: string }): Promise<Item> {
  const { data, error } = await createItemApiV1ItemsPost({ body: payload });
  if (error || !data) {
    throw toApiError("Failed to create item", error);
  }
  return data;
}

function toApiError(fallbackMessage: string, detail: unknown): ApiError {
  return new ApiError(extractErrorMessage(detail) ?? fallbackMessage, detail);
}

function extractErrorMessage(detail: unknown): string | undefined {
  if (!isRecord(detail)) {
    return undefined;
  }

  const directDetail = detail.detail;
  if (typeof directDetail === "string") {
    return directDetail;
  }

  if (Array.isArray(directDetail)) {
    const firstMessage = directDetail.find((entry): entry is { msg: string } => {
      return isRecord(entry) && typeof entry.msg === "string";
    });
    return firstMessage?.msg;
  }

  if (typeof detail.message === "string") {
    return detail.message;
  }

  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
