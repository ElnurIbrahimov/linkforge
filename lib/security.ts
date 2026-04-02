import { NextRequest } from "next/server";

/**
 * Verify that a request originates from the same site (CSRF protection).
 * Checks Origin header first, falls back to Referer.
 * Returns true if the request is safe, false if it should be rejected.
 */
export function verifyCsrf(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const host = request.headers.get("host");

  if (!host) return false;

  // Check Origin header (preferred)
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }

  // Fall back to Referer
  if (referer) {
    try {
      const refererHost = new URL(referer).host;
      return refererHost === host;
    } catch {
      return false;
    }
  }

  // No Origin or Referer — could be a direct API call.
  // For the track endpoint (called by visitor browsers), this should be present.
  // For authenticated endpoints, the auth check itself is sufficient.
  return false;
}

/**
 * Validate and sanitize a string for safe rendering.
 * Strips any HTML tags and limits length.
 */
export function sanitizeText(input: string, maxLength = 500): string {
  return input
    .replace(/<[^>]*>/g, "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .trim()
    .slice(0, maxLength);
}

/**
 * Validate that an IP address is a valid IPv4 or IPv6 address.
 */
export function isValidIp(ip: string): boolean {
  // IPv4
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) {
    return ip.split(".").every(n => parseInt(n) >= 0 && parseInt(n) <= 255);
  }
  // IPv6 (simplified check)
  if (/^[0-9a-fA-F:]+$/.test(ip) && ip.includes(":")) {
    return true;
  }
  return false;
}
