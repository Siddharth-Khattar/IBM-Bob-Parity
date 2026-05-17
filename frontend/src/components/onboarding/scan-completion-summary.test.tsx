// ABOUTME: Verifies post-scan completion CTA routing.
// ABOUTME: Protects the repository overview link from stale scan-scoped references.

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

import { ScanCompletionSummary } from "@/components/onboarding/scan-completion-summary";

describe("ScanCompletionSummary", () => {
  it("links to the repository overview dashboard", () => {
    render(
      <MemoryRouter>
        <ScanCompletionSummary
          totalArtifacts={12}
          succeededCount={2}
          failedCount={0}
          durationSeconds={8}
          scanStatus="completed"
          failedSourceTypes={[]}
          repoId="repo-abc-123"
          onRetryFailed={vi.fn()}
          isRetrying={false}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: /view repository dashboard/i })).toHaveAttribute(
      "href",
      "/repos/repo-abc-123/overview",
    );
  });
});
