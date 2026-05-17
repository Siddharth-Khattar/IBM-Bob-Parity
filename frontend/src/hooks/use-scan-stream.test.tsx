// ABOUTME: Tests scan SSE state handling for extraction failure events.
// ABOUTME: Uses a small EventSource double so hook behavior stays deterministic.

import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useScanStream } from "@/hooks/use-scan-stream";

type EventCallback = (event: MessageEvent) => void;

class FakeEventSource {
  static instances: FakeEventSource[] = [];

  readonly listeners = new Map<string, EventCallback[]>();
  readonly url: string;
  readonly options: EventSourceInit | undefined;
  onerror: (() => void) | null = null;
  closed = false;

  constructor(url: string, options?: EventSourceInit) {
    this.url = url;
    this.options = options;
    FakeEventSource.instances.push(this);
  }

  addEventListener(type: string, callback: EventCallback): void {
    const callbacks = this.listeners.get(type) ?? [];
    callbacks.push(callback);
    this.listeners.set(type, callbacks);
  }

  close(): void {
    this.closed = true;
  }

  emit(type: string, data: object, lastEventId = "1"): void {
    const event = { data: JSON.stringify(data), lastEventId } as MessageEvent;
    for (const callback of this.listeners.get(type) ?? []) {
      callback(event);
    }
  }
}

describe("useScanStream", () => {
  afterEach(() => {
    FakeEventSource.instances = [];
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it("renders extraction failure state from SSE", () => {
    vi.stubGlobal("EventSource", FakeEventSource);

    const { result } = renderHook(() => useScanStream("scan-123"));
    const eventSource = FakeEventSource.instances[0];
    if (eventSource === undefined) {
      throw new Error("Expected useScanStream to create an EventSource");
    }

    act(() => {
      eventSource.emit(
        "extraction_failed",
        {
          error_type: "configuration",
          error_message: "APP_LLM_API_KEY must be set when APP_LLM_PROVIDER=openai.",
        },
        "9",
      );
    });

    expect(result.current.extractionStatus).toBe("failed");
    expect(result.current.extractionErrorMessage).toBe(
      "APP_LLM_API_KEY must be set when APP_LLM_PROVIDER=openai.",
    );
    expect(result.current.lastEventId).toBe(9);
    expect(eventSource.closed).toBe(true);
  });
});
