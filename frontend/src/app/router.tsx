// ABOUTME: Defines the browser routing tree for the app shell.
// ABOUTME: Exports route objects so tests and future feature routes share one source.
import { createBrowserRouter, type RouteObject } from "react-router";

import { AppShellLayout, RootLayout, RouteErrorBoundary } from "@/app/route-elements";
import { DesignSystemPage } from "@/pages/design-system-page";
import { ItemsPage } from "@/pages/items-page";
import { LandingPage } from "@/pages/landing-page";
import { NotFoundPage } from "@/pages/not-found-page";

export const routes = [
  {
    path: "/",
    element: <RootLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <LandingPage /> },
      {
        element: <AppShellLayout />,
        children: [
          { path: "app", element: <ItemsPage /> },
          { path: "design-system", element: <DesignSystemPage /> },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
] satisfies RouteObject[];

export const router = createBrowserRouter(routes);
