// ABOUTME: Repository overview page showing aggregated stats and source health.
// ABOUTME: Extracts repoId from URL params and renders the dashboard stat grid, health summary, and orchestration DAG.

import { useState } from "react";
import { useParams } from "react-router";

import { SourceHealthSummary } from "@/components/dashboard/source-health-summary";
import { StatCardGrid } from "@/components/dashboard/stat-card-grid";
import { OrchestrationPanel } from "@/components/orchestration/orchestration-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { useRepoOverview } from "@/hooks/use-repo-overview";
import { getStoredScanSession } from "@/hooks/use-scan-stream";

export function RepoOverviewPage() {
  const { repoId } = useParams<{ repoId: string }>();

  if (!repoId) {
    return (
      <div className="flex items-center justify-center py-20 text-[14px] text-ink-muted">
        No repository selected. Please select a repository to view its overview.
      </div>
    );
  }

  return <RepoOverviewContent repoId={repoId} />;
}

function RepoOverviewContent({ repoId }: { repoId: string }) {
  const { data: stats, isLoading, isError } = useRepoOverview(repoId);
  const [_selectedAgentId, setSelectedAgentId] = useState<string | null>(null);

  // Derive scanId from sessionStorage (persisted by useScanStream)
  const storedSession = getStoredScanSession();
  const scanId = storedSession?.scanId ?? null;

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-5xl p-8">
        <Skeleton className="mb-6 h-9 w-64" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Skeleton className="h-28 rounded-lg" />
          <Skeleton className="h-28 rounded-lg" />
          <Skeleton className="h-28 rounded-lg" />
        </div>
        <Skeleton className="mt-6 h-20 rounded-lg" />
      </div>
    );
  }

  if (isError || !stats) {
    return (
      <div className="mx-auto w-full max-w-5xl p-8">
        <p className="text-[14px] text-danger">
          Failed to load repository overview. Please try again.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl p-8">
      <header className="mb-6">
        <h1 className="font-display text-3xl font-bold text-ink">Repository Overview</h1>
      </header>

      <section className="space-y-6">
        <StatCardGrid stats={stats} />
        <SourceHealthSummary sourceHealth={stats.source_health} />
        <OrchestrationPanel scanId={scanId} repoId={repoId} onAgentSelect={setSelectedAgentId} />
      </section>
    </div>
  );
}
