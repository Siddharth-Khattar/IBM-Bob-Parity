// ABOUTME: React hook managing a native EventSource connection to the scan SSE stream (OBS-01, OBS-04).
// ABOUTME: Persists last event ID to sessionStorage for page-reload reconnection (D-20).

import { useEffect, useRef, useState } from "react";
import { logger } from "@/lib/logger";

const STORAGE_KEY_SCAN_ID = "parity_scan_id";
const STORAGE_KEY_LAST_EVENT_ID = "parity_last_event_id";

export type SourceTypeState =
  | "waiting"
  | "fetching"
  | "done"
  | "empty"
  | "failed"
  | "unsupported"
  | "skipped";

export type AgentStatus = "running" | "completed" | "failed";

export type ScanProgressState = {
  sourceTypeStates: Record<string, SourceTypeState>;
  artifactCounts: Record<string, number>;
  expectedCounts: Record<string, number>;
  sourceErrors: Record<string, string>;
  scanStatus: "active" | "completed" | "partial" | "failed" | null;
  totalArtifacts: number;
  succeededCount: number;
  failedCount: number;
  durationSeconds: number;
  lastEventId: number | null;
  isReconnecting: boolean;
  extractionStatus: "running" | "completed" | "failed" | null;
  extractionErrorMessage: string | null;
  agentStatuses: Record<string, AgentStatus>;
  agentMemoryCounts: Record<string, number>;
  totalMemoriesExtracted: number;
};

const INITIAL_STATE: ScanProgressState = {
  sourceTypeStates: {},
  artifactCounts: {},
  expectedCounts: {},
  sourceErrors: {},
  scanStatus: null,
  totalArtifacts: 0,
  succeededCount: 0,
  failedCount: 0,
  durationSeconds: 0,
  lastEventId: null,
  isReconnecting: false,
  extractionStatus: null,
  extractionErrorMessage: null,
  agentStatuses: {},
  agentMemoryCounts: {},
  totalMemoriesExtracted: 0,
};

function parseEventId(raw: string, fallback: number | null): number | null {
  const parsed = parseInt(raw, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

export function useScanStream(scanId: string | null): ScanProgressState {
  const [state, setState] = useState<ScanProgressState>(INITIAL_STATE);
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!scanId) {
      return;
    }

    // Persist current scan id for page-reload reconnection
    const storedScanId = sessionStorage.getItem(STORAGE_KEY_SCAN_ID);
    const storedLastEventId = sessionStorage.getItem(STORAGE_KEY_LAST_EVENT_ID);
    sessionStorage.setItem(STORAGE_KEY_SCAN_ID, scanId);

    // Detect reconnection scenario
    if (scanId === storedScanId && storedLastEventId !== null) {
      setState((prev) => ({ ...prev, isReconnecting: true }));
    }

    const es = new EventSource(`/api/v1/scans/${scanId}/stream`, { withCredentials: true });
    esRef.current = es;

    es.addEventListener("source_fetching", (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data) as {
          source_type: string;
          artifacts_expected: number;
          artifacts_fetched: number;
        };
        const eventId = parseEventId(e.lastEventId, null);
        setState((prev) => {
          const newId = eventId ?? prev.lastEventId;
          if (newId !== null) {
            sessionStorage.setItem(STORAGE_KEY_LAST_EVENT_ID, String(newId));
          }
          return {
            ...prev,
            lastEventId: newId,
            sourceTypeStates: { ...prev.sourceTypeStates, [data.source_type]: "fetching" },
            expectedCounts: { ...prev.expectedCounts, [data.source_type]: data.artifacts_expected },
            artifactCounts: { ...prev.artifactCounts, [data.source_type]: data.artifacts_fetched },
          };
        });
      } catch (err) {
        logger.error("Failed to parse source_fetching event", { scanId, error: String(err) });
      }
    });

    es.addEventListener("source_complete", (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data) as {
          source_type: string;
          artifacts_fetched: number;
          artifacts_expected: number;
          status?: "complete" | "empty";
        };
        const eventId = parseEventId(e.lastEventId, null);
        setState((prev) => {
          const newId = eventId ?? prev.lastEventId;
          if (newId !== null) {
            sessionStorage.setItem(STORAGE_KEY_LAST_EVENT_ID, String(newId));
          }
          return {
            ...prev,
            lastEventId: newId,
            sourceTypeStates: {
              ...prev.sourceTypeStates,
              [data.source_type]: data.status === "empty" ? "empty" : "done",
            },
            artifactCounts: { ...prev.artifactCounts, [data.source_type]: data.artifacts_fetched },
            expectedCounts: { ...prev.expectedCounts, [data.source_type]: data.artifacts_expected },
          };
        });
      } catch (err) {
        logger.error("Failed to parse source_complete event", { scanId, error: String(err) });
      }
    });

    es.addEventListener("source_failed", (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data) as {
          source_type: string;
          error_message: string;
        };
        const eventId = parseEventId(e.lastEventId, null);
        setState((prev) => {
          const newId = eventId ?? prev.lastEventId;
          if (newId !== null) {
            sessionStorage.setItem(STORAGE_KEY_LAST_EVENT_ID, String(newId));
          }
          return {
            ...prev,
            lastEventId: newId,
            sourceTypeStates: { ...prev.sourceTypeStates, [data.source_type]: "failed" },
            sourceErrors: { ...prev.sourceErrors, [data.source_type]: data.error_message },
          };
        });
      } catch (err) {
        logger.error("Failed to parse source_failed event", { scanId, error: String(err) });
      }
    });

    es.addEventListener("source_unsupported", (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data) as {
          source_type: string;
          error_message: string;
        };
        const eventId = parseEventId(e.lastEventId, null);
        setState((prev) => {
          const newId = eventId ?? prev.lastEventId;
          if (newId !== null) {
            sessionStorage.setItem(STORAGE_KEY_LAST_EVENT_ID, String(newId));
          }
          return {
            ...prev,
            lastEventId: newId,
            sourceTypeStates: { ...prev.sourceTypeStates, [data.source_type]: "unsupported" },
            sourceErrors: { ...prev.sourceErrors, [data.source_type]: data.error_message },
          };
        });
      } catch (err) {
        logger.error("Failed to parse source_unsupported event", { scanId, error: String(err) });
      }
    });

    es.addEventListener("source_skipped", (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data) as {
          source_type: string;
          error_message: string;
        };
        const eventId = parseEventId(e.lastEventId, null);
        setState((prev) => {
          const newId = eventId ?? prev.lastEventId;
          if (newId !== null) {
            sessionStorage.setItem(STORAGE_KEY_LAST_EVENT_ID, String(newId));
          }
          return {
            ...prev,
            lastEventId: newId,
            sourceTypeStates: { ...prev.sourceTypeStates, [data.source_type]: "skipped" },
            sourceErrors: { ...prev.sourceErrors, [data.source_type]: data.error_message },
          };
        });
      } catch (err) {
        logger.error("Failed to parse source_skipped event", { scanId, error: String(err) });
      }
    });

    es.addEventListener("scan_complete", (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data) as {
          status: string;
          total_artifacts: number;
          succeeded_count: number;
          failed_count: number;
          duration_seconds: number;
        };
        const eventId = parseEventId(e.lastEventId, null);
        setState((prev) => {
          const newId = eventId ?? prev.lastEventId;
          if (newId !== null) {
            sessionStorage.setItem(STORAGE_KEY_LAST_EVENT_ID, String(newId));
          }
          return {
            ...prev,
            lastEventId: newId,
            scanStatus: data.status as "completed" | "partial" | "failed",
            totalArtifacts: data.total_artifacts,
            succeededCount: data.succeeded_count,
            failedCount: data.failed_count,
            durationSeconds: data.duration_seconds,
          };
        });
      } catch (err) {
        logger.error("Failed to parse scan_complete event", { scanId, error: String(err) });
      }
    });

    es.addEventListener("extraction_started", (e: MessageEvent) => {
      const eventId = parseEventId(e.lastEventId, null);
      setState((prev) => {
        const newId = eventId ?? prev.lastEventId;
        if (newId !== null) {
          sessionStorage.setItem(STORAGE_KEY_LAST_EVENT_ID, String(newId));
        }
        return {
          ...prev,
          lastEventId: newId,
          extractionStatus: "running",
          extractionErrorMessage: null,
        };
      });
    });

    es.addEventListener("agent_started", (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data) as { agent_type: string };
        const eventId = parseEventId(e.lastEventId, null);
        setState((prev) => {
          const newId = eventId ?? prev.lastEventId;
          if (newId !== null) {
            sessionStorage.setItem(STORAGE_KEY_LAST_EVENT_ID, String(newId));
          }
          return {
            ...prev,
            lastEventId: newId,
            agentStatuses: { ...prev.agentStatuses, [data.agent_type]: "running" },
          };
        });
      } catch (err) {
        logger.error("Failed to parse agent_started event", { scanId, error: String(err) });
      }
    });

    es.addEventListener("agent_completed", (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data) as { agent_type: string; memory_count: number };
        const eventId = parseEventId(e.lastEventId, null);
        setState((prev) => {
          const newId = eventId ?? prev.lastEventId;
          if (newId !== null) {
            sessionStorage.setItem(STORAGE_KEY_LAST_EVENT_ID, String(newId));
          }
          return {
            ...prev,
            lastEventId: newId,
            agentStatuses: { ...prev.agentStatuses, [data.agent_type]: "completed" },
            agentMemoryCounts: { ...prev.agentMemoryCounts, [data.agent_type]: data.memory_count },
          };
        });
      } catch (err) {
        logger.error("Failed to parse agent_completed event", { scanId, error: String(err) });
      }
    });

    es.addEventListener("extraction_completed", (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data) as { total_memories: number };
        const eventId = parseEventId(e.lastEventId, null);
        setState((prev) => {
          const newId = eventId ?? prev.lastEventId;
          if (newId !== null) {
            sessionStorage.setItem(STORAGE_KEY_LAST_EVENT_ID, String(newId));
          }
          return {
            ...prev,
            lastEventId: newId,
            extractionStatus: "completed",
            totalMemoriesExtracted: data.total_memories,
          };
        });
        // Extraction is the final phase: clear sessionStorage and close
        sessionStorage.removeItem(STORAGE_KEY_SCAN_ID);
        sessionStorage.removeItem(STORAGE_KEY_LAST_EVENT_ID);
        es.close();
      } catch (err) {
        logger.error("Failed to parse extraction_completed event", { scanId, error: String(err) });
      }
    });

    es.addEventListener("extraction_failed", (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data) as { error_message?: string };
        const eventId = parseEventId(e.lastEventId, null);
        setState((prev) => {
          const newId = eventId ?? prev.lastEventId;
          if (newId !== null) {
            sessionStorage.setItem(STORAGE_KEY_LAST_EVENT_ID, String(newId));
          }
          return {
            ...prev,
            lastEventId: newId,
            extractionStatus: "failed",
            extractionErrorMessage:
              data.error_message ??
              "Memory extraction failed. Check backend configuration and logs.",
          };
        });
        sessionStorage.removeItem(STORAGE_KEY_SCAN_ID);
        sessionStorage.removeItem(STORAGE_KEY_LAST_EVENT_ID);
        es.close();
      } catch (err) {
        logger.error("Failed to parse extraction_failed event", { scanId, error: String(err) });
      }
    });

    es.addEventListener("heartbeat", (e: MessageEvent) => {
      const eventId = parseEventId(e.lastEventId, null);
      setState((prev) => {
        const newId = eventId ?? prev.lastEventId;
        if (newId !== null) {
          sessionStorage.setItem(STORAGE_KEY_LAST_EVENT_ID, String(newId));
        }
        return { ...prev, lastEventId: newId };
      });
    });

    es.onerror = () => {
      logger.warn("scan_stream_error", { scanId });
      // Do NOT close: browser auto-reconnects with Last-Event-ID
    };

    return () => {
      es.close();
      esRef.current = null;
    };
  }, [scanId]);

  return state;
}

export function getStoredScanSession(): { scanId: string; lastEventId: string | null } | null {
  const scanId = sessionStorage.getItem(STORAGE_KEY_SCAN_ID);
  if (!scanId) return null;
  return { scanId, lastEventId: sessionStorage.getItem(STORAGE_KEY_LAST_EVENT_ID) };
}
