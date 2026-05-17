// ABOUTME: Verifies post-scan completion CTA routing.
// ABOUTME: Protects the scan-scoped memories route from stale repository-detail links.

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

import { ScanCompletionSummary } from "@/components/onboarding/scan-completion-summary";

describe("ScanCompletionSummary", () => {
  it("links to the scan-scoped memories page", () => {
    render(
      <MemoryRouter>
        <ScanCompletionSummary
          totalArtifacts={12}
          succeededCount={2}
          failedCount={0}
          durationSeconds={8}
          scanStatus="completed"
          failedSourceTypes={[]}
          scanId="scan-123"
          onRetryFailed={vi.fn()}
          isRetrying={false}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: /explore memories/i })).toHaveAttribute(
      "href",
      "/memories?scanId=scan-123",
    );
  });
});
