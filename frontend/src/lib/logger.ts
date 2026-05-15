// ABOUTME: Provides structured browser logging with redaction and trace context.
// ABOUTME: Gives diagnostics one stable API before any vendor logging service is chosen.
import { env } from "@/config/env";

type LogLevel = "debug" | "info" | "warn" | "error";
type ConfiguredLogLevel = LogLevel | "silent";

export type LogContext = Record<string, unknown>;

type SerializableValue =
  | null
  | boolean
  | number
  | string
  | SerializableValue[]
  | { [key: string]: SerializableValue };

interface LogEvent {
  id: string;
  level: LogLevel;
  message: string;
  timestamp: string;
  traceId: string;
  url?: string;
  userAgent?: string;
  context?: Record<string, SerializableValue>;
  error?: Record<string, SerializableValue>;
}

const levelWeight: Record<ConfiguredLogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: Number.POSITIVE_INFINITY,
};

const redactedKeyPattern = /authorization|cookie|password|secret|token|api[-_]?key|session/i;

const traceId = createId();

function write(level: LogLevel, message: string, context?: LogContext) {
  if (!shouldLog(level)) {
    return undefined;
  }

  const event = createLogEvent(level, message, context);
  writeToConsole(event);

  return event.id;
}

function writeError(message: string, error: unknown, context?: LogContext) {
  if (!shouldLog("error")) {
    return undefined;
  }

  const event = createLogEvent("error", message, context, error);
  writeToConsole(event);

  return event.id;
}

export const logger = {
  debug: (message: string, context?: LogContext) => write("debug", message, context),
  info: (message: string, context?: LogContext) => write("info", message, context),
  warn: (message: string, context?: LogContext) => write("warn", message, context),
  error: writeError,
};

function shouldLog(level: LogLevel) {
  return levelWeight[level] >= levelWeight[env.logLevel];
}

function createLogEvent(
  level: LogLevel,
  message: string,
  context?: LogContext,
  error?: unknown,
): LogEvent {
  const browserContext = getBrowserContext();
  const normalizedContext = context ? normalizeContext(context) : undefined;
  const normalizedError = error ? serializeError(error) : undefined;

  return removeUndefinedValues({
    id: createId(),
    level,
    message,
    timestamp: new Date().toISOString(),
    traceId,
    url: browserContext.url,
    userAgent: browserContext.userAgent,
    context: normalizedContext,
    error: normalizedError,
  });
}

function getBrowserContext() {
  if (typeof window === "undefined") {
    return {};
  }

  return {
    url: window.location.href,
    userAgent: window.navigator.userAgent,
  };
}

function normalizeContext(context: LogContext) {
  const normalized: Record<string, SerializableValue> = {};

  for (const [key, value] of Object.entries(context)) {
    normalized[key] = redactedKeyPattern.test(key) ? "[redacted]" : toSerializableValue(value);
  }

  return normalized;
}

function serializeError(error: unknown): Record<string, SerializableValue> {
  if (error instanceof Error) {
    const serialized: Record<string, SerializableValue> = {
      name: error.name,
      message: error.message,
    };

    if (error.stack) {
      serialized.stack = error.stack;
    }

    if (typeof error.cause !== "undefined") {
      serialized.cause = toSerializableValue(error.cause);
    }

    return serialized;
  }

  return {
    name: "NonErrorThrown",
    message: stringifySerializableValue(toSerializableValue(error)),
  };
}

function toSerializableValue(value: unknown, depth = 0): SerializableValue {
  if (depth > 4) {
    return "[max-depth]";
  }

  if (value === null) {
    return null;
  }

  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? value : String(value);
  }

  if (typeof value === "boolean") {
    return value;
  }

  if (value instanceof Error) {
    return serializeError(value);
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map((item) => toSerializableValue(item, depth + 1));
  }

  if (typeof value === "object") {
    const normalized: Record<string, SerializableValue> = {};

    for (const [key, nestedValue] of Object.entries(value)) {
      normalized[key] = redactedKeyPattern.test(key)
        ? "[redacted]"
        : toSerializableValue(nestedValue, depth + 1);
    }

    return normalized;
  }

  if (typeof value === "undefined") {
    return "[undefined]";
  }

  if (typeof value === "bigint") {
    return value.toString();
  }

  if (typeof value === "symbol") {
    return value.description ?? value.toString();
  }

  if (typeof value === "function") {
    return "[function]";
  }

  return "[unknown]";
}

function writeToConsole(event: LogEvent) {
  console[event.level](`[${event.level}] ${event.message}`, event);
}

function stringifySerializableValue(value: SerializableValue) {
  if (typeof value === "string") {
    return value;
  }

  try {
    return JSON.stringify(value);
  } catch {
    return "[unserializable]";
  }
}

function createId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function removeUndefinedValues<T extends Record<string, unknown>>(value: T) {
  const result: Record<string, unknown> = {};

  for (const [key, nestedValue] of Object.entries(value)) {
    if (typeof nestedValue !== "undefined") {
      result[key] = nestedValue;
    }
  }

  return result as {
    [Key in keyof T as undefined extends T[Key] ? Key : Key]: Exclude<T[Key], undefined>;
  };
}
