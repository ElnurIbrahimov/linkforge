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

/**
 * Blocked IPv6 localhost addresses for SSRF protection.
 */
const BLOCKED_IPV6_LOCALHOST = ["::1", "::ffff:127.0.0.1", "::ffff:0:0:0:0"];

/**
 * Check if a hostname is a blocked localhost address (IPv4 or IPv6).
 */
export function isLocalhost(hostname: string): boolean {
  // IPv4 localhost
  if (hostname === "localhost" || hostname.startsWith("127.") || hostname.startsWith("0.0.0.0")) {
    return true;
  }
  // IPv6 localhost
  if (BLOCKED_IPV6_LOCALHOST.includes(hostname)) {
    return true;
  }
  // link-local addresses
  if (hostname.startsWith("169.254.") || hostname.startsWith("fe80:")) {
    return true;
  }
  return false;
}

/**
 * Validate a URL for SSRF protection.
 * Returns false if the URL points to localhost or private networks.
 */
export function validateUrlForSsrf(urlString: string): boolean {
  try {
    const url = new URL(urlString);
    const hostname = url.hostname;

    // Block private IP ranges
    if (
      hostname.startsWith("10.") ||
      hostname.startsWith("172.16.") ||
      hostname.startsWith("192.168.") ||
      hostname.startsWith("127.") ||
      hostname.startsWith("169.254.") ||
      hostname.startsWith("0.0.0.0") ||
      isLocalhost(hostname) ||
      hostname.endsWith(".internal")
    ) {
      return false;
    }

    // Block localhost variants
    if (hostname === "localhost" || isLocalhost(hostname)) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}
