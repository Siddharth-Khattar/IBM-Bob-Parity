// ABOUTME: Verifies the router renders the onboarding page and app-shell routes.
// ABOUTME: Protects routing from regressions as product routes evolve.

vi.mock("@lottiefiles/dotlottie-react", () => ({
  DotLottieReact: ({ autoplay, loop }: { autoplay?: boolean; loop?: boolean }) => (
    <canvas
      aria-hidden
      data-autoplay={String(autoplay)}
      data-loop={String(loop)}
      data-testid="dotlottie-stub"
      height={200}
      width={280}
    />
  ),
}));

vi.mock("@shared/api/generated/sdk.gen", () => ({
  listMemories: () => Promise.resolve({ data: [] }),
}));

import { QueryClient } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it, vi } from "vitest";

import { AppProviders } from "@/app/providers";
import { routes } from "@/app/router";

function renderAt(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
}

describe("router", () => {
  it("renders the onboarding page at /", () => {
    renderAt("/");
    expect(
      screen.getByRole("heading", {
        name: /scan a repository/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /check repository/i })).toBeInTheDocument();
  });

  it("renders the design system page at /design-system", () => {
    renderAt("/design-system");
    expect(screen.getByRole("heading", { level: 1, name: /numbers/i })).toBeInTheDocument();
  });

  it("renders the scan-scoped memories page at /memories", () => {
    renderAt("/memories?scanId=scan-123");
    expect(
      screen.getByRole("heading", { level: 1, name: /extracted memories/i }),
    ).toBeInTheDocument();
  });

  it("renders the not-found page for unknown paths", () => {
    renderAt("/this-route-does-not-exist");
    expect(screen.getByRole("heading", { level: 1, name: "404" })).toBeInTheDocument();
    expect(
      screen.getByText("“Sometimes being lost is the best way to find yourself.”"),
    ).toBeInTheDocument();
    expect(screen.getByText(/LJ Vanier/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /back to home/i })).toHaveAttribute("href", "/");
    expect(screen.getByTestId("dotlottie-stub")).toHaveAttribute("data-autoplay", "true");
    expect(screen.getByTestId("dotlottie-stub")).toHaveAttribute("data-loop", "true");
  });
});
