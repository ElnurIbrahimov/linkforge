/**
 * Structured logger for production debugging.
 * Outputs JSON lines that Vercel Logs can parse and filter.
 * In development, outputs human-readable format.
 * Supports request ID correlation for tracing via AsyncLocalStorage.
 */

import { AsyncLocalStorage } from "async_hooks";

const isDev = process.env.NODE_ENV === "development";

interface LogContext {
  requestId?: string;
  [key: string]: string | number | boolean | null | undefined;
}

// AsyncLocalStorage ensures request IDs are automatically cleaned up when the
// request context ends (no memory leak risk in serverless environments)
const requestIdStorage = new AsyncLocalStorage<string>();

function formatLog(level: string, message: string, context?: LogContext): string {
  const storeRequestId = requestIdStorage.getStore();
  const requestId = context?.requestId ?? storeRequestId;
  const mergedContext = { ...context, ...(requestId ? { requestId } : {}) };

  if (isDev) {
    const ctx = Object.keys(mergedContext).length > 0
      ? ` ${JSON.stringify(mergedContext)}`
      : "";
    return `[${level.toUpperCase()}] ${message}${ctx}`;
  }

  return JSON.stringify({
    level,
    message,
    ...mergedContext,
    timestamp: new Date().toISOString(),
  });
}

export const logger = {
  info(message: string, context?: LogContext) {
    console.log(formatLog("info", message, context));
  },

  warn(message: string, context?: LogContext) {
    console.warn(formatLog("warn", message, context));
  },

  error(message: string, context?: LogContext) {
    console.error(formatLog("error", message, context));
  },

  /**
   * Run a function with a request ID that will be automatically
   * included in all log messages within that async context.
   * Uses AsyncLocalStorage so the ID is cleaned up when the
   * context ends — no memory leak risk in serverless.
   */
  withRequestId<T>(requestId: string, fn: () => T): T {
    return requestIdStorage.run(requestId, fn);
  },

  getRequestId(): string | undefined {
    return requestIdStorage.getStore();
  }
};
