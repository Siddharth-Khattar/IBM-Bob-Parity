// ABOUTME: Main onboarding page where users paste a repo URL, select source types, and start a scan.
// ABOUTME: Progressive disclosure: URL input always visible, source grid expands after probe success.
import type {
  RepositoryRead,
  ScanSnapshotRead,
  ScanSourceAttemptRead,
  SourceCapabilityRead,
} from "@shared/api/generated/types.gen";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  CircleDot,
  Code2,
  GitCommit,
  GitPullRequest,
  Loader2,
  MessageSquareText,
  Workflow,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";

import { getArtifactCounts, listScanHistory, probeRepository } from "@/api/repos";
import type { ApiError } from "@/api/scans";
import { createScan, getScanSnapshot, getSourceCapabilities, retryFailedScan } from "@/api/scans";
import { type DepthPreset, DepthPresetChips } from "@/components/onboarding/depth-preset-chips";
import { ExtractionProgress } from "@/components/onboarding/extraction-progress";
import { OAuthPrompt } from "@/components/onboarding/oauth-prompt";
import { RepoUrlInput } from "@/components/onboarding/repo-url-input";
import { ScanCompletionSummary } from "@/components/onboarding/scan-completion-summary";
import { ScanHistoryList } from "@/components/onboarding/scan-history-list";
import type { SourceTypeProgressConfig } from "@/components/onboarding/scan-progress-grid";
import { ScanProgressGrid } from "@/components/onboarding/scan-progress-grid";
import { SourceTypeGrid } from "@/components/onboarding/source-type-grid";
import { Button } from "@/components/ui/button";
import type { ScanProgressState, SourceTypeState } from "@/hooks/use-scan-stream";
import { getStoredScanSession, useScanStream } from "@/hooks/use-scan-stream";
import { logger } from "@/lib/logger";

// Source type icon mapping shared between selection grid and progress grid
const SOURCE_TYPE_ICON_MAP: Record<string, LucideIcon> = {
  code: Code2,
  pull_requests: GitPullRequest,
  reviews: MessageSquareText,
  issues: CircleDot,
  commits: GitCommit,
  wiki: BookOpen,
  pipelines: Workflow,
};

const SOURCE_TYPE_LABEL_MAP: Record<string, string> = {
  code: "Code",
  pull_requests: "Pull Requests",
  reviews: "Reviews",
  issues: "Issues",
  commits: "Commits",
  wiki: "Wiki",
  pipelines: "Pipelines",
};

function detectProvider(url: string): "github" | "gitlab" {
  if (/gitlab\.com/.test(url)) return "gitlab";
  return "github";
}

function sourceAttemptStatusToState(status: ScanSourceAttemptRead["status"]): SourceTypeState {
  if (status === "complete") return "done";
  return status;
}

function sourceLabel(sourceCapabilities: SourceCapabilityRead[], id: string): string {
  return (
    sourceCapabilities.find((source) => source.id === id)?.label ?? SOURCE_TYPE_LABEL_MAP[id] ?? id
  );
}

function snapshotSourceTypes(snapshot: ScanSnapshotRead): string[] {
  if (snapshot.source_attempts.length > 0) {
    return snapshot.source_attempts.map((attempt) => attempt.source_type);
  }
  return Object.keys(snapshot.source_type_states);
}

type ViewMode = "form" | "progress" | "complete";

export function OnboardingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [submittedUrl, setSubmittedUrl] = useState<string | null>(null);
  const [selectedSourceTypes, setSelectedSourceTypes] = useState<string[]>([]);
  // Phase 2 state
  const [depthPreset, setDepthPreset] = useState<DepthPreset>("standard");
  const [activeScanId, setActiveScanId] = useState<string | null>(null);
  const [activeRepositoryId, setActiveRepositoryId] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [conflictError, setConflictError] = useState<string | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);
  const [showReconnectNotice, setShowReconnectNotice] = useState(false);
  // Holds snapshot-hydrated completion state for D-21 (scan finished while away)
  const [snapshotCompletion, setSnapshotCompletion] = useState<ScanProgressState | null>(null);

  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Scan history query (D-04): fetch previously scanned repos tied to this browser session
  const { data: scanHistoryData } = useQuery({
    queryKey: ["scan-history"],
    queryFn: listScanHistory,
    staleTime: 60_000,
  });

  const handleHistorySelect = useCallback((repo: RepositoryRead) => {
    setSubmittedUrl(repo.url);
  }, []);

  // D-06: Post-OAuth URL pre-fill
  useEffect(() => {
    const repoUrlParam = searchParams.get("repo_url");
    if (repoUrlParam) {
      setSubmittedUrl(repoUrlParam);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleValidUrl = useCallback((url: string) => {
    setSubmittedUrl(url);
  }, []);

  const capabilityProvider = submittedUrl ? detectProvider(submittedUrl) : undefined;
  const { data: sourceCapabilitiesData, isFetching: isLoadingSourceCapabilities } = useQuery({
    queryKey: ["source-capabilities", capabilityProvider ?? "all"],
    queryFn: () => getSourceCapabilities(capabilityProvider),
    staleTime: 5 * 60_000,
  });

  const sourceCapabilities = useMemo(
    () => sourceCapabilitiesData?.sources ?? [],
    [sourceCapabilitiesData?.sources],
  );

  const defaultSourceTypes = useMemo(
    () =>
      sourceCapabilities
        .filter((source) => source.supported && source.default_selected)
        .map((source) => source.id),
    [sourceCapabilities],
  );

  useEffect(() => {
    if (sourceCapabilities.length === 0) return;
    const supportedSourceIds = new Set(
      sourceCapabilities.filter((source) => source.supported).map((source) => source.id),
    );
    setSelectedSourceTypes((current) => {
      const supportedCurrent = current.filter((id) => supportedSourceIds.has(id));
      return supportedCurrent.length > 0 ? supportedCurrent : defaultSourceTypes;
    });
  }, [defaultSourceTypes, sourceCapabilities]);

  // Probe query: fires only when URL is submitted
  const { data: probeResult, isFetching: isProbing } = useQuery({
    queryKey: ["repo-probe", submittedUrl],
    queryFn: () => probeRepository(submittedUrl as string),
    enabled: submittedUrl !== null,
    retry: false,
    staleTime: 30_000,
  });

  const isPublic = probeResult?.is_public === true;
  const isPrivateAccessible = probeResult?.is_private === true;
  const canProceed = isPublic || isPrivateAccessible;

  // Scan mutation
  const scanMutation = useMutation({
    mutationFn: (params: { url: string; sourceTypes: string[]; depthPreset: DepthPreset }) =>
      createScan({
        repository_url: params.url,
        source_types: params.sourceTypes,
        depth_preset: params.depthPreset,
      }),
  });

  // Artifact counts for the form view (Phase 1)
  const repositoryId = scanMutation.data?.repository_id;
  const { data: countsData } = useQuery({
    queryKey: ["artifact-counts", repositoryId],
    queryFn: () => getArtifactCounts(repositoryId as string),
    enabled: canProceed && repositoryId !== undefined,
    staleTime: 60_000,
  });

  const countsMap: Record<string, number | undefined> = {};
  if (countsData) {
    for (const entry of countsData) {
      countsMap[entry.source_type] = entry.count;
    }
  }

  // SSE stream hook
  const streamState = useScanStream(activeScanId);

  // On mount: check sessionStorage for in-progress scan (D-20)
  useEffect(() => {
    const stored = getStoredScanSession();
    if (!stored) return;

    getScanSnapshot(stored.scanId)
      .then((snapshot) => {
        if (snapshot.status === "pending" || snapshot.status === "active") {
          // Scan still active: reconnect
          setSelectedSourceTypes(snapshotSourceTypes(snapshot));
          setActiveScanId(stored.scanId);
          setActiveRepositoryId(snapshot.repository_id);
          setIsScanning(true);
          setShowReconnectNotice(true);
        } else {
          // Scan completed while away (D-21): show completion directly
          const states =
            snapshot.source_attempts.length > 0
              ? snapshot.source_attempts.reduce<Record<string, SourceTypeState>>((acc, attempt) => {
                  acc[attempt.source_type] = sourceAttemptStatusToState(attempt.status);
                  return acc;
                }, {})
              : (snapshot.source_type_states as Record<string, SourceTypeState>);
          const succeeded = Object.values(states).filter(
            (s) => s === "done" || s === "empty",
          ).length;
          const failed = Object.values(states).filter(
            (s) => s === "failed" || s === "unsupported" || s === "skipped",
          ).length;
          const totalArtifacts =
            snapshot.source_attempts.length > 0
              ? snapshot.source_attempts.reduce(
                  (sum, attempt) => sum + attempt.artifacts_fetched,
                  0,
                )
              : Object.values(snapshot.artifact_counts).reduce((sum, n) => sum + n, 0);
          const sourceErrors = snapshot.source_attempts.reduce<Record<string, string>>(
            (acc, attempt) => {
              if (attempt.latest_error) acc[attempt.source_type] = attempt.latest_error;
              return acc;
            },
            {},
          );

          setSnapshotCompletion({
            sourceTypeStates: states,
            artifactCounts: snapshot.artifact_counts,
            expectedCounts: snapshot.expected_counts,
            sourceErrors,
            scanStatus: snapshot.status as "completed" | "partial" | "failed",
            totalArtifacts,
            succeededCount: succeeded,
            failedCount: failed,
            durationSeconds: 0,
            lastEventId: snapshot.last_event_id,
            isReconnecting: false,
            extractionStatus: snapshot.extraction_status as
              | "running"
              | "completed"
              | "failed"
              | null,
            extractionErrorMessage: snapshot.latest_error ?? null,
            agentStatuses: {},
            agentMemoryCounts: {},
            totalMemoriesExtracted: 0,
          });
          setActiveScanId(stored.scanId);
          setActiveRepositoryId(snapshot.repository_id);
          setSelectedSourceTypes(snapshotSourceTypes(snapshot));
        }
      })
      .catch((err) => {
        logger.warn("Failed to restore scan session", {
          scanId: stored.scanId,
          error: String(err),
        });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-dismiss reconnect notice after 3 seconds
  useEffect(() => {
    if (showReconnectNotice) {
      reconnectTimerRef.current = setTimeout(() => {
        setShowReconnectNotice(false);
      }, 3000);
      return () => {
        if (reconnectTimerRef.current) {
          clearTimeout(reconnectTimerRef.current);
        }
      };
    }
  }, [showReconnectNotice]);

  // Detect scan completion from SSE
  useEffect(() => {
    if (streamState.scanStatus !== null && isScanning) {
      setIsScanning(false);
    }
  }, [streamState.scanStatus, isScanning]);

  // Determine current view mode
  const viewMode: ViewMode = useMemo(() => {
    if (isScanning) return "progress";
    if (streamState.scanStatus !== null || snapshotCompletion !== null) return "complete";
    return "form";
  }, [isScanning, streamState.scanStatus, snapshotCompletion]);

  // The effective completion state (live SSE or hydrated from snapshot)
  const completionState: ScanProgressState =
    streamState.scanStatus !== null ? streamState : (snapshotCompletion ?? streamState);

  // Source type progress config for the grid
  const sourceTypeProgressConfigs: SourceTypeProgressConfig[] = useMemo(
    () =>
      selectedSourceTypes.map((id) => ({
        id,
        label: sourceLabel(sourceCapabilities, id),
        icon: SOURCE_TYPE_ICON_MAP[id] ?? Code2,
      })),
    [selectedSourceTypes, sourceCapabilities],
  );

  // Failed source types for completion summary
  const failedSourceTypes = useMemo(() => {
    const stateMap = completionState.sourceTypeStates;
    return Object.entries(stateMap)
      .filter(([, state]) => state === "failed" || state === "unsupported" || state === "skipped")
      .map(([id]) => ({
        id,
        label: sourceLabel(sourceCapabilities, id),
      }));
  }, [completionState.sourceTypeStates, sourceCapabilities]);

  function handleStartScan() {
    if (!submittedUrl) return;
    setConflictError(null);
    scanMutation.mutate(
      { url: submittedUrl, sourceTypes: selectedSourceTypes, depthPreset },
      {
        onSuccess: (data) => {
          setActiveScanId(data.id);
          setActiveRepositoryId(data.repository_id);
          setIsScanning(true);
        },
        onError: (error) => {
          const apiErr = error as ApiError;
          if (apiErr.statusCode === 409) {
            setConflictError("A scan is already in progress for this repository.");
          }
        },
      },
    );
  }

  function handleRetryFailed() {
    if (!activeScanId) return;
    setIsRetrying(true);
    setConflictError(null);

    retryFailedScan(activeScanId)
      .then(() => {
        // Reset to progress view with the same scan ID (D-07: no new scan created)
        setSnapshotCompletion(null);
        setIsScanning(true);
      })
      .catch((error) => {
        const apiErr = error as ApiError;
        if (apiErr.statusCode === 409) {
          setConflictError("A scan is already in progress for this repository.");
        } else {
          setConflictError(apiErr.message ?? "Retry failed unexpectedly.");
        }
      })
      .finally(() => {
        setIsRetrying(false);
      });
  }

  // Whether to show scan history
  const showHistory = viewMode === "form" && !canProceed;

  return (
    <main className="grid min-h-svh place-items-center bg-canvas px-6 py-20" id="main-content">
      <section className="w-full max-w-2xl space-y-8">
        <div className="space-y-3 text-center">
          <p className="font-utility text-[11px] font-semibold uppercase tracking-[0.10em] text-ink-soft">
            Parity Explore
          </p>
          <h1 className="font-display text-[44px] font-semibold leading-[1.08] text-ink sm:text-[56px] sm:leading-[1.02]">
            Scan a repository
          </h1>
          <p className="text-[16px] leading-[1.60] text-ink-soft">
            Paste a public GitHub repository URL to extract structured knowledge from its history.
          </p>
        </div>

        {/* D-01: Single URL input - disabled while scanning */}
        <RepoUrlInput onValidUrl={handleValidUrl} isProbing={isProbing} disabled={isScanning} />

        {/* D-04: Scan history for returning users - hidden during active scan */}
        {showHistory && scanHistoryData && scanHistoryData.length > 0 && (
          <ScanHistoryList repos={scanHistoryData} onSelect={handleHistorySelect} />
        )}

        {/* D-05: Inline OAuth prompt when probe returns possibly_private */}
        <AnimatePresence>
          {probeResult && !isPublic && probeResult.possibly_private && submittedUrl && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
            >
              <OAuthPrompt provider={detectProvider(submittedUrl)} repoUrl={submittedUrl} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Form view: Source type selection + depth chips + start button */}
        <AnimatePresence mode="wait">
          {viewMode === "form" && canProceed && (
            <motion.div
              key="form-view"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-6"
            >
              <div className="space-y-1.5">
                <h2 className="text-[20px] font-semibold leading-[1.30] text-ink">
                  Choose source types
                </h2>
                <p className="text-[15px] leading-[1.50] text-ink-soft">
                  Select the artifact types available for this repository.
                </p>
              </div>

              <SourceTypeGrid
                sources={sourceCapabilities}
                value={selectedSourceTypes}
                onChange={setSelectedSourceTypes}
                counts={countsMap}
              />

              {/* D-01, D-04: Depth preset chips below source type grid */}
              <div className="mt-6">
                <DepthPresetChips value={depthPreset} onChange={setDepthPreset} />
              </div>

              <Button
                size="lg"
                className="w-full"
                disabled={
                  selectedSourceTypes.length === 0 ||
                  scanMutation.isPending ||
                  isLoadingSourceCapabilities
                }
                onClick={handleStartScan}
              >
                {scanMutation.isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Scanning...
                  </>
                ) : (
                  "Start Scan"
                )}
              </Button>

              {/* Empty state: no source types selected */}
              {selectedSourceTypes.length === 0 && (
                <p className="text-center text-[14px] text-ink-soft">
                  Select at least one source type to start scanning.
                </p>
              )}

              {/* 409 conflict error banner */}
              {conflictError && (
                <div className="rounded-md bg-danger-bg p-3 text-[14px] text-danger">
                  {conflictError}
                </div>
              )}
            </motion.div>
          )}

          {/* Progress view: live scan state */}
          {viewMode === "progress" && (
            <motion.div
              key="progress-view"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <p className="mb-4 font-utility text-[11px] font-semibold uppercase tracking-[0.10em] text-ink-soft">
                SCANNING...
              </p>

              {/* Reconnect notice */}
              <AnimatePresence>
                {(streamState.isReconnecting || showReconnectNotice) && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mb-4 rounded-md border border-brand-soft-border bg-brand-soft px-4 py-2 text-[13px] font-medium text-brand"
                  >
                    Reconnected to active scan.
                  </motion.div>
                )}
              </AnimatePresence>

              <ScanProgressGrid
                sourceTypes={sourceTypeProgressConfigs}
                states={streamState.sourceTypeStates}
                artifactCounts={streamState.artifactCounts}
                expectedCounts={streamState.expectedCounts}
                errors={streamState.sourceErrors}
              />
            </motion.div>
          )}

          {/* Completion view */}
          {viewMode === "complete" && (
            <motion.div
              key="complete-view"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <ScanCompletionSummary
                totalArtifacts={completionState.totalArtifacts}
                succeededCount={completionState.succeededCount}
                failedCount={completionState.failedCount}
                durationSeconds={completionState.durationSeconds}
                scanStatus={
                  completionState.scanStatus === "completed" ||
                  completionState.scanStatus === "partial"
                    ? completionState.scanStatus
                    : "failed"
                }
                failedSourceTypes={failedSourceTypes}
                repoId={activeRepositoryId ?? repositoryId ?? ""}
                onRetryFailed={handleRetryFailed}
                isRetrying={isRetrying}
              />

              <ExtractionProgress
                extractionStatus={completionState.extractionStatus}
                extractionErrorMessage={completionState.extractionErrorMessage}
                agentStatuses={completionState.agentStatuses}
                agentMemoryCounts={completionState.agentMemoryCounts}
                totalMemoriesExtracted={completionState.totalMemoriesExtracted}
              />

              {/* Conflict error for retry */}
              {conflictError && (
                <div className="mt-3 rounded-md bg-danger-bg p-3 text-[14px] text-danger">
                  {conflictError}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Scan error feedback (non-409) */}
        {scanMutation.isError && !conflictError && (
          <div className="rounded-lg border border-danger/20 bg-danger-bg p-4">
            <p className="text-[14px] font-medium text-danger">Scan failed</p>
            <p className="mt-1 text-[14px] leading-[1.40] text-ink-soft">
              {scanMutation.error.message}
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
