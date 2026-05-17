// ABOUTME: Defines the browser routing tree for the app shell.
// ABOUTME: Exports route objects so tests and future feature routes share one source.
import { createBrowserRouter, type RouteObject } from "react-router";

import { AppShellLayout, RootLayout, RouteErrorBoundary } from "@/app/route-elements";
import { DecisionTimelinePage } from "@/pages/decision-timeline-page";
import { DesignSystemPage } from "@/pages/design-system-page";
import { MemoriesPage } from "@/pages/memories-page";
import { MemoryBrowserPage } from "@/pages/memory-browser-page";
import { NotFoundPage } from "@/pages/not-found-page";
import { OnboardingPage } from "@/pages/onboarding-page";
import { RepoOverviewPage } from "@/pages/repo-overview-page";

export const routes = [
  {
    path: "/",
    element: <RootLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <OnboardingPage /> },
      {
        element: <AppShellLayout />,
        children: [
          { path: "design-system", element: <DesignSystemPage /> },
          { path: "memories", element: <MemoriesPage /> },
          { path: "repos/:repoId/overview", element: <RepoOverviewPage /> },
          { path: "repos/:repoId/memories", element: <MemoryBrowserPage /> },
          { path: "repos/:repoId/timeline", element: <DecisionTimelinePage /> },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
] satisfies RouteObject[];

export const router = createBrowserRouter(routes);
