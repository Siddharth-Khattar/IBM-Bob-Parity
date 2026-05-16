// ABOUTME: Main onboarding page where users paste a repo URL, select source types, and start a scan.
// ABOUTME: Progressive disclosure: URL input always visible, source grid expands after probe success.
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useState } from "react";

import { getArtifactCounts, probeRepository } from "@/api/repos";
import { createScan } from "@/api/scans";
import { RepoUrlInput } from "@/components/onboarding/repo-url-input";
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

export function OnboardingPage() {
  const [submittedUrl, setSubmittedUrl] = useState<string | null>(null);
  // D-09: all 7 types selected by default
  // D-12: selections reset to all types per load, making them always re-configurable
  const [selectedSourceTypes, setSelectedSourceTypes] = useState<string[]>(ALL_SOURCE_TYPES);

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
    enabled: isPublic && repositoryId !== undefined,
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
    <main className="grid min-h-svh place-items-center px-6 py-20" id="main-content">
      <section className="w-full max-w-2xl space-y-8">
        <div className="space-y-2 text-center">
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Parity Explore
          </p>
          <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
            Scan a repository
          </h1>
          <p className="text-pretty text-muted-foreground">
            Paste a public GitHub repository URL to extract structured knowledge from its history.
          </p>
        </div>

        {/* D-01: Single URL input */}
        <RepoUrlInput onValidUrl={handleValidUrl} isProbing={isProbing} />

        {/* D-02/D-03: Inline validation feedback, same-page expansion */}
        <AnimatePresence>
          {probeResult && !isPublic && probeResult.possibly_private && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200"
            >
              <p className="font-medium">This repository appears to be private.</p>
              <p className="mt-1 text-amber-700 dark:text-amber-300">
                Connect your GitHub account to scan private repositories.
              </p>
              <Button variant="outline" size="sm" className="mt-3" asChild>
                <a
                  href={`/api/v1/auth/github/start?repo_url=${encodeURIComponent(submittedUrl ?? "")}`}
                >
                  Connect GitHub
                </a>
              </Button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Source type selection (D-09, D-10) - expands after probe returns is_public */}
        <AnimatePresence>
          {isPublic && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="space-y-6"
            >
              <div className="space-y-2">
                <h2 className="text-lg font-medium">Choose source types</h2>
                <p className="text-sm text-muted-foreground">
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
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-lg border border-green-200 bg-green-50 p-6 dark:border-green-800 dark:bg-green-950/30"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 size-5 text-green-600 dark:text-green-400" />
                <div className="space-y-1">
                  <p className="font-medium text-green-800 dark:text-green-200">Scan complete</p>
                  <p className="text-sm text-green-700 dark:text-green-300">
                    {scanMutation.data.artifact_count} artifacts collected from{" "}
                    {scanMutation.data.source_types.length} source types.
                  </p>
                  <p className="text-xs text-green-600/80 dark:text-green-400/80">
                    Scan ID: {scanMutation.data.id}
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Scan error feedback */}
        {scanMutation.isError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/30 dark:text-red-200">
            <p className="font-medium">Scan failed</p>
            <p className="mt-1">{scanMutation.error.message}</p>
          </div>
        )}
      </section>
    </main>
  );
}
