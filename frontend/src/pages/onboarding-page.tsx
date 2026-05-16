// ABOUTME: Main onboarding page where users paste a repo URL, select source types, and start a scan.
// ABOUTME: Progressive disclosure: URL input always visible, source grid expands after probe success.
import type { RepositoryRead } from "@shared/api/generated/types.gen";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";

import { getArtifactCounts, listScanHistory, probeRepository } from "@/api/repos";
import { createScan } from "@/api/scans";
import { OAuthPrompt } from "@/components/onboarding/oauth-prompt";
import { RepoUrlInput } from "@/components/onboarding/repo-url-input";
import { ScanHistoryList } from "@/components/onboarding/scan-history-list";
import { SourceTypeGrid } from "@/components/onboarding/source-type-grid";
import { Button } from "@/components/ui/button";

const ALL_SOURCE_TYPES = [
  "code",
  "pull_requests",
  "reviews",
  "issues",
  "commits",
  "wiki",
  "pipelines",
];

function detectProvider(url: string): "github" | "gitlab" {
  if (/gitlab\.com/.test(url)) return "gitlab";
  return "github";
}

export function OnboardingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [submittedUrl, setSubmittedUrl] = useState<string | null>(null);
  // D-09: all 7 types selected by default
  // D-12: selections reset to all types per load, making them always re-configurable
  const [selectedSourceTypes, setSelectedSourceTypes] = useState<string[]>(ALL_SOURCE_TYPES);

  // Scan history query (D-04): fetch previously scanned repos tied to this browser session
  const { data: scanHistoryData } = useQuery({
    queryKey: ["scan-history"],
    queryFn: listScanHistory,
    staleTime: 60_000,
  });

  const handleHistorySelect = useCallback((repo: RepositoryRead) => {
    setSubmittedUrl(repo.url);
  }, []);

  // D-06: Post-OAuth URL pre-fill. When the OAuth callback redirects back to /
  // with a repo_url query param, auto-fill the URL and trigger the probe.
  useEffect(() => {
    const repoUrlParam = searchParams.get("repo_url");
    if (repoUrlParam) {
      setSubmittedUrl(repoUrlParam);
      // Clean the query param from the URL bar so refresh doesn't re-trigger
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleValidUrl = useCallback((url: string) => {
    setSubmittedUrl(url);
  }, []);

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
  // Allow scan to proceed for both public repos and private repos with stored OAuth token
  const canProceed = isPublic || isPrivateAccessible;

  // Artifact counts query (D-11): fires after probe succeeds and we have a repositoryId
  // Since probe doesn't return repositoryId (only the scan creates the repo),
  // counts will be fetched from the scan result, or we use separate logic.
  // For now, we still trigger it if we can get the repositoryId from scan mutation result.

  // Scan mutation
  const scanMutation = useMutation({
    mutationFn: (params: { url: string; sourceTypes: string[] }) =>
      createScan({ repository_url: params.url, source_types: params.sourceTypes }),
  });

  // After scan succeeds, try fetching counts with the repositoryId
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

  function handleStartScan() {
    if (!submittedUrl) return;
    scanMutation.mutate({ url: submittedUrl, sourceTypes: selectedSourceTypes });
  }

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

        {/* D-01: Single URL input */}
        <RepoUrlInput onValidUrl={handleValidUrl} isProbing={isProbing} />

        {/* D-04: Scan history for returning users - deprioritized once scanning is active */}
        {!canProceed && scanHistoryData && scanHistoryData.length > 0 && (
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

        {/* Source type selection (D-09, D-10) - expands after probe returns is_public or is_private */}
        <AnimatePresence>
          {canProceed && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-6"
            >
              <div className="space-y-1.5">
                <h2 className="text-[20px] font-semibold leading-[1.30] text-ink">
                  Choose source types
                </h2>
                <p className="text-[15px] leading-[1.50] text-ink-soft">
                  Select which artifact types to scan. All types are enabled by default.
                </p>
              </div>

              <SourceTypeGrid
                value={selectedSourceTypes}
                onChange={setSelectedSourceTypes}
                counts={countsMap}
              />

              <Button
                size="lg"
                className="w-full"
                disabled={selectedSourceTypes.length === 0 || scanMutation.isPending}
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
            </motion.div>
          )}
        </AnimatePresence>

        {/* Scan result confirmation */}
        <AnimatePresence>
          {scanMutation.isSuccess && scanMutation.data && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-lg border border-success/20 bg-success-bg p-6"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 size-5 text-success" />
                <div className="space-y-1">
                  <p className="text-[15px] font-medium text-success">Scan complete</p>
                  <p className="text-[14px] leading-[1.40] text-ink-soft">
                    {scanMutation.data.artifact_count} artifacts collected from{" "}
                    {scanMutation.data.source_types.length} source types.
                  </p>
                  <p className="font-utility text-[11px] tracking-[0.08em] text-ink-muted">
                    Scan ID: {scanMutation.data.id}
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Scan error feedback */}
        {scanMutation.isError && (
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
