// ABOUTME: Renders shared route boundary elements for the app router.
// ABOUTME: Keeps component exports separate from route configuration for Fast Refresh.
import { isRouteErrorResponse, Link, Outlet, useRouteError } from "react-router";

import { AppShell } from "@/components/layout/app-shell";

export function RootLayout() {
  return (
    <div className="min-h-svh bg-background text-foreground antialiased">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        href="#main-content"
      >
        Skip to content
      </a>
      <Outlet />
    </div>
  );
}

export function AppShellLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

export function RouteErrorBoundary() {
  const error = useRouteError();
  const message = getRouteErrorMessage(error);

  return (
    <main className="grid min-h-svh place-items-center px-6 py-16">
      <section className="w-full max-w-lg space-y-6 text-center">
        <div className="space-y-3">
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Route error
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">Something needs attention.</h1>
          <p className="text-muted-foreground">{message}</p>
        </div>
        <Link
          className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          to="/"
        >
          Back to start
        </Link>
      </section>
    </main>
  );
}

function getRouteErrorMessage(error: unknown) {
  if (isRouteErrorResponse(error)) {
    return `${String(error.status)} ${error.statusText}`;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "An unknown routing error occurred.";
}
