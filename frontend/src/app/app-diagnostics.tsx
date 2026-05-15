// ABOUTME: Registers browser-level diagnostics for uncaught errors and rejections.
// ABOUTME: Routes unexpected runtime failures through the shared structured logger.
import { useEffect } from "react";

import { logger } from "@/lib/logger";

export function AppDiagnostics() {
  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      logger.error("Unhandled browser error", event.error ?? event.message, {
        filename: event.filename,
        lineNumber: event.lineno,
        columnNumber: event.colno,
      });
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      logger.error("Unhandled promise rejection", event.reason);
    };

    window.addEventListener("error", handleError);
    window.addEventListener("unhandledrejection", handleUnhandledRejection);

    return () => {
      window.removeEventListener("error", handleError);
      window.removeEventListener("unhandledrejection", handleUnhandledRejection);
    };
  }, []);

  return null;
}
