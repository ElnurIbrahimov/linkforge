/**
 * Structured logger for production debugging.
 * Outputs JSON lines that Vercel Logs can parse and filter.
 * In development, outputs human-readable format.
 */

const isDev = process.env.NODE_ENV === "development";

interface LogContext {
  [key: string]: string | number | boolean | null | undefined;
}

function formatLog(level: string, message: string, context?: LogContext): string {
  if (isDev) {
    const ctx = context ? ` ${JSON.stringify(context)}` : "";
    return `[${level.toUpperCase()}] ${message}${ctx}`;
  }
  return JSON.stringify({
    level,
    message,
    ...context,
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
};
