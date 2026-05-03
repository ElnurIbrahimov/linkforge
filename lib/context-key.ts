export type ReferrerClass = "organic" | "social" | "search" | "direct" | "unknown";
export type UtmSourceClass = "none" | "google" | "facebook" | "instagram" | "tiktok" | "twitter" | "linkedin" | "email" | "other";

export function classifyReferrer(referrer: string | null): ReferrerClass {
  if (!referrer) return "direct";
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "").toLowerCase();
    if (/google|bing|duckduckgo|yahoo|baidu|yandex/.test(host)) return "search";
    if (/facebook|twitter|instagram|tiktok|linkedin|threads/.test(host)) return "social";
    return "organic";
  } catch {
    return "unknown";
  }
}

export function classifyUtmSource(utmSource: string | null): UtmSourceClass {
  if (!utmSource) return "none";
  const s = utmSource.toLowerCase();
  if (s.includes("google")) return "google";
  if (s.includes("facebook") || s.includes("fb")) return "facebook";
  if (s.includes("instagram") || s.includes("ig")) return "instagram";
  if (s.includes("tiktok") || s.includes("tt")) return "tiktok";
  if (s.includes("twitter") || s.includes("x.com")) return "twitter";
  if (s.includes("linkedin") || s.includes("li")) return "linkedin";
  if (s.includes("email") || s.includes("mail") || s.includes("newsletter")) return "email";
  return "other";
}

export interface ContextKeyParts {
  device: string;
  country: string;
  timeOfDay: string;
  referrer_class: ReferrerClass;
  utm_source_class: UtmSourceClass;
}

export function buildContextKey(
  device: string,
  country: string | null,
  hour: number,
  referrer: string | null,
  utmSource: string | null
): string {
  const timeOfDay =
    hour >= 6 && hour < 12
      ? "morning"
      : hour >= 12 && hour < 18
        ? "afternoon"
        : hour >= 18
          ? "evening"
          : "night";
  const referrerClass = classifyReferrer(referrer);
  const utmClass = classifyUtmSource(utmSource);
  return `${device || "*"}|${country || "*"}|${timeOfDay}|${referrerClass}|${utmClass}`;
}

export function buildSegmentKey(deviceType: string, country: string | null, hour: number): string {
  const device = deviceType || "*";
  const region = country || "*";
  const timeOfDay =
    hour >= 6 && hour < 12
      ? "morning"
      : hour >= 12 && hour < 18
        ? "afternoon"
        : hour >= 18
          ? "evening"
          : "night";
  return `${device}|${region}|${timeOfDay}`;
}

export function fallbackContextKeys(contextKey: string): string[] {
  const parts = contextKey.split("|");
  return [
    contextKey,
    parts[0] + "|" + parts[1] + "|" + parts[2] + "|*|*",
    parts[0] + "|" + parts[1] + "|" + parts[2] + "|" + parts[3] + "|none",
    parts[0] + "|" + parts[1] + "|" + parts[2],
    "*|*|*",
  ];
}