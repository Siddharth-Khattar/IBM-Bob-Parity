// ABOUTME: Boots the React app into the HTML root element.
// ABOUTME: Configures the generated API client base URL once, then mounts global providers.

import { client as apiClient } from "@shared/api/generated/client.gen";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import { AppErrorBoundary } from "@/app/app-error-boundary";
import { AppProviders } from "@/app/providers";
import { router } from "@/app/router";
import { env } from "@/config/env";
import "@/styles/globals.css";

// SDK URLs already include the /api prefix (FastAPI mounts the router there).
// In dev, leave this empty so vite proxies /api/* to the backend; in prod, set
// VITE_API_BASE_URL to the backend's root URL (no /api suffix).
apiClient.setConfig({
  baseUrl: env.apiBaseUrl ?? "",
});

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error('Root element with id "root" was not found.');
}

createRoot(rootElement).render(
  <StrictMode>
    <AppErrorBoundary>
      <AppProviders>
        <RouterProvider router={router} />
      </AppProviders>
    </AppErrorBoundary>
  </StrictMode>,
);
