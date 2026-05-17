// ABOUTME: Verifies memory cards render lower-case backend status values correctly.
// ABOUTME: Protects curation UI against enum casing mismatches from persisted memory rows.

import type { MemoryRead } from "@shared/api/generated/types.gen";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MemoryCard } from "@/components/memories/memory-card";

const baseMemory: MemoryRead = {
  id: "memory-1",
  memory_type: "decision",
  subtype: null,
  title: "Use async SQLAlchemy",
  summary: "The backend uses async database sessions.",
  status: "confirmed",
  confidence_level: "high",
  agent_type: "decision",
  created_at: "2026-05-17T00:00:00.000Z",
};

describe("MemoryCard", () => {
  it("shows lower-case non-candidate statuses", () => {
    render(
      <MemoryCard memory={baseMemory} selected={false} onSelect={vi.fn()} onAction={vi.fn()} />,
    );

    expect(screen.getByText("confirmed")).toBeInTheDocument();
  });

  it("does not show a status badge for lower-case candidate status", () => {
    render(
      <MemoryCard
        memory={{ ...baseMemory, status: "candidate" }}
        selected={false}
        onSelect={vi.fn()}
        onAction={vi.fn()}
      />,
    );

    expect(screen.queryByText("candidate")).not.toBeInTheDocument();
  });
});
