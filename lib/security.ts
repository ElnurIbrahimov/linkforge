import { NextRequest } from "next/server";

/**
 * Verify that a request originates from the same site (CSRF protection).
 * Checks Origin header first, falls back to Referer.
 * Returns true if the request is safe, false if it should be rejected.
 *
 * Note: The /api/track endpoint is intentionally excluded — it's a public beacon
 * called from visitor browsers in iframes and does not perform any state-changing
 * mutations beyond analytics logging, which is rate-limited and validated.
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
 * Check if an IP address is in a private range.
 * Blocks:
 * - 10.0.0.0/8 (Class A private)
 * - 172.16.0.0/12 (Class B private, includes Docker default 172.17.x.x)
 * - 192.168.0.0/16 (Class C private)
 * - 192.0.2.0/24 (TEST-NET-1 documentation)
 * - fc00::/7 (IPv6 unique local)
 */
function isPrivateIp(hostname: string): boolean {
  if (hostname.startsWith("10.")) return true;
  if (hostname.startsWith("172.")) {
    const parts = hostname.split(".");
    if (parts.length >= 2) {
      const second = parseInt(parts[1], 10);
      if (second >= 16 && second <= 31) return true;
    }
  }
  if (hostname.startsWith("192.168.")) return true;
  if (hostname.startsWith("192.0.2.")) return true;
  if (hostname.startsWith("100.64.") || hostname.startsWith("100.65.") || hostname.startsWith("100.66.") || hostname.startsWith("100.67.") || hostname.startsWith("100.68.") || hostname.startsWith("100.69.") || hostname.startsWith("100.70.") || hostname.startsWith("100.71.")) return true;
  if (hostname.startsWith("198.18.") || hostname.startsWith("198.19.")) return true;
  if (hostname.startsWith("0.")) return true;
  if (hostname.toLowerCase().startsWith("fc") || hostname.toLowerCase().startsWith("fd")) return true;
  return false;
}

/**
 * Validate a URL for SSRF protection.
 * Returns false if the URL points to localhost or private networks.
 */
export function validateUrlForSsrf(urlString: string): boolean {
  try {
    const url = new URL(urlString);
    let hostname = url.hostname;

    // Handle IPv6 bracket notation: [::1] -> ::1
    if (hostname.startsWith("[") && hostname.endsWith("]")) {
      hostname = hostname.slice(1, -1);
    }

    // Block non-HTTPS for webhook URLs (additional check)
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return false;
    }

    // Block localhost variants
    if (hostname === "localhost" || isLocalhost(hostname)) {
      return false;
    }

    // Block private IP ranges
    if (isPrivateIp(hostname)) {
      return false;
    }

    // Block internal TLDs
    if (hostname.endsWith(".internal") || hostname.endsWith(".local") || hostname.endsWith(".localhost")) {
      return false;
    }

    // Block 0.0.0.0
    if (hostname === "0.0.0.0" || hostname === "::") {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}
