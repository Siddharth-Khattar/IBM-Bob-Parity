// ABOUTME: Captures React render failures and reports them through structured logging.
// ABOUTME: Gives users a recoverable fallback while preserving diagnostic context.
import { Component, type ErrorInfo, type PropsWithChildren } from "react";

import { logger } from "@/lib/logger";

interface AppErrorBoundaryState {
  errorId: string | null;
}

export class AppErrorBoundary extends Component<PropsWithChildren, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { errorId: null };

  static getDerivedStateFromError() {
    return { errorId: "pending" };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const errorId = logger.error("React render error", error, {
      componentStack: errorInfo.componentStack,
    });

    this.setState({ errorId: errorId ?? "not-logged" });
  }

  render() {
    if (this.state.errorId) {
      return (
        <main className="grid min-h-svh place-items-center bg-background px-6 py-16 text-foreground">
          <section className="w-full max-w-lg space-y-4 text-center">
            <p className="text-sm font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Application error
            </p>
            <h1 className="text-3xl font-semibold tracking-tight">Something went wrong.</h1>
            <p className="text-muted-foreground">
              Try refreshing the page. If it keeps happening, the error id can help trace the root
              cause.
            </p>
            {this.state.errorId !== "pending" ? (
              <code className="inline-flex rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground">
                {this.state.errorId}
              </code>
            ) : null}
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
