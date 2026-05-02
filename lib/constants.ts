/** Shared accent gradient used across the app */
export const ACCENT_GRADIENT = "linear-gradient(135deg, var(--accent), #ec4899)";

/** Allowed image upload extensions */
export const ALLOWED_IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "gif", "webp", "svg"];

/** Max upload file size in bytes (5MB) */
export const MAX_UPLOAD_SIZE = 5 * 1024 * 1024;

/** Rate limiting defaults */
export const RATE_LIMIT = 60;
export const RATE_WINDOW_MS = 60_000;

/** Email collection rate limits */
export const EMAIL_RATE_LIMIT = 3;
export const EMAIL_RATE_WINDOW_MS = 5 * 60_000; // 5 minutes

/** Analytics display limits */
export const TOP_COUNTRIES_LIMIT = 6;
export const TOP_REFERRERS_LIMIT = 5;
export const TOP_LINKS_LIMIT = 5;
export const ANALYTICS_DAYS = 14;

/**
 * Sanitize a value for safe CSV output.
 * Escapes double quotes and prefixes dangerous formula characters (=, +, -, @).
 */
export function csvSafe(val: string): string {
  let s = String(val ?? "").replace(/"/g, '""');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s}"`;
}
