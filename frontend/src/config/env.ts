// ABOUTME: Validates public Vite environment variables at runtime.
// ABOUTME: Gives feature code a typed config object instead of raw import.meta.env access.
import { z } from "zod";

const envSchema = z.object({
  VITE_API_BASE_URL: z.url().optional().or(z.literal("")),
  VITE_LOG_LEVEL: z.enum(["debug", "info", "warn", "error", "silent"]).optional().or(z.literal("")),
});

const parsedEnv = envSchema.parse(import.meta.env);
const apiBaseUrl = parsedEnv.VITE_API_BASE_URL;
const configuredLogLevel = parsedEnv.VITE_LOG_LEVEL;

export const env = {
  apiBaseUrl: apiBaseUrl === "" ? undefined : apiBaseUrl,
  logLevel:
    configuredLogLevel === "" || typeof configuredLogLevel === "undefined"
      ? import.meta.env.DEV
        ? "debug"
        : "warn"
      : configuredLogLevel,
} as const;
