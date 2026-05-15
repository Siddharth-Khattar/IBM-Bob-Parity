// ABOUTME: Configures Vite for the React + TypeScript frontend.
// ABOUTME: Wires tsconfig path aliases, the dev /api proxy, and Vitest's jsdom setup.
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

const envDir = "..";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, "");
  const proxyTarget = env.VITE_API_PROXY_TARGET || "http://localhost:8000";

  return {
    envDir,
    plugins: [react(), tailwindcss()],
    optimizeDeps: {
      // Pre-bundles the ThorVG player so dev cold starts stay predictable across Docker bind mounts.
      include: ["@lottiefiles/dotlottie-react"],
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: "dotlottie-vendor",
                test: /node_modules[\\/](?:\.bun[\\/][^\\/]+[\\/]node_modules[\\/])?@lottiefiles[\\/]/,
                priority: 30,
              },
              {
                name: "react-vendor",
                test: /node_modules[\\/](?:\.bun[\\/][^\\/]+[\\/]node_modules[\\/])?(?:@tanstack[\\/]react-query|react|react-dom|react-router)[\\/]/,
                priority: 20,
              },
            ],
          },
        },
      },
    },
    resolve: {
      tsconfigPaths: true,
    },
    server: {
      host: "0.0.0.0",
      port: 5173,
      watch: {
        ignored: ["**/shared/api/generated/**"],
      },
      proxy: {
        "/api": {
          target: proxyTarget,
          changeOrigin: true,
        },
      },
    },
    test: {
      css: true,
      environment: "jsdom",
      setupFiles: "./src/test/setup.ts",
    },
  };
});
