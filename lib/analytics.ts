export function getDeviceType(userAgent: string): string {
  if (/tablet|ipad|playbook|silk/i.test(userAgent)) return "tablet";
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(userAgent)) return "mobile";
  return "desktop";
}

import type { EventType } from "@/lib/types";

export function getBrowser(userAgent: string): string {
  if (/firefox/i.test(userAgent)) return "Firefox";
  if (/edg/i.test(userAgent)) return "Edge";
  if (/opera|opr/i.test(userAgent)) return "Opera";
  if (/chrome/i.test(userAgent)) return "Chrome";
  if (/safari/i.test(userAgent)) return "Safari";
  return "Other";
}

export function aggregateLinkClicks(
  events: Array<{ link_id: string | null }>
): Map<string, number> {
  const clickMap = new Map<string, number>();
  for (const event of events) {
    if (event.link_id) {
      clickMap.set(event.link_id, (clickMap.get(event.link_id) || 0) + 1);
    }
  }
  return clickMap;
}

interface AnalyticsEventRow {
  event_type: EventType;
  link_id: string | null;
  referrer: string | null;
  country: string | null;
  device_type: string | null;
  browser: string | null;
  session_hash?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  created_at: string;
}

interface AnalyticsLinkRow {
  id: string;
  title: string;
  icon: string;
}

type DashboardEventRow = Pick<AnalyticsEventRow, "event_type" | "link_id" | "created_at">;

function isoDaysAgo(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
}

function buildDailySeries(events: Pick<AnalyticsEventRow, "created_at">[], days: number): number[] {
  const dailyMap = new Map<string, number>();

  for (let i = days - 1; i >= 0; i--) {
    const day = new Date();
    day.setDate(day.getDate() - i);
    dailyMap.set(day.toISOString().split("T")[0], 0);
  }

  for (const event of events) {
    const day = event.created_at.split("T")[0];
    if (dailyMap.has(day)) {
      dailyMap.set(day, (dailyMap.get(day) || 0) + 1);
    }
  }

  return [...dailyMap.values()];
}

export function aggregateDashboardMetrics(
  events: DashboardEventRow[],
  links: AnalyticsLinkRow[],
  days: number,
  topLinksLimit: number,
) {
  const currentSince = isoDaysAgo(days);
  const previousSince = isoDaysAgo(days * 2);

  const currentEvents = events.filter((event) => event.created_at >= currentSince);
  const previousEvents = events.filter(
    (event) => event.created_at >= previousSince && event.created_at < currentSince,
  );

  const currentViews = currentEvents.filter((event) => event.event_type === "page_view");
  const currentClicks = currentEvents.filter((event) => event.event_type === "link_click");
  const previousViews = previousEvents.filter((event) => event.event_type === "page_view");
  const previousClicks = previousEvents.filter((event) => event.event_type === "link_click");

  const totalViews = currentViews.length;
  const totalClicks = currentClicks.length;
  const prevViews = previousViews.length;
  const prevClicks = previousClicks.length;
  const ctr = totalViews > 0 ? ((totalClicks / totalViews) * 100).toFixed(1) : "0";
  const prevCtr = prevViews > 0 ? (prevClicks / prevViews) * 100 : 0;

  const clickMap = aggregateLinkClicks(currentClicks);

  return {
    totalViews,
    totalClicks,
    ctr,
    viewChange: prevViews > 0 ? (((totalViews - prevViews) / prevViews) * 100).toFixed(0) : null,
    clickChange: prevClicks > 0 ? (((totalClicks - prevClicks) / prevClicks) * 100).toFixed(0) : null,
    ctrChange: prevCtr > 0 ? (parseFloat(ctr) - prevCtr).toFixed(1) : null,
    dailyData: buildDailySeries(currentViews, days),
    topLinks: links
      .map((link) => ({ ...link, clicks: clickMap.get(link.id) || 0 }))
      .sort((a, b) => b.clicks - a.clicks)
      .slice(0, topLinksLimit),
  };
}

export function aggregateAnalyticsMetrics(
  events: AnalyticsEventRow[],
  links: AnalyticsLinkRow[],
  days: number,
  topCountriesLimit: number,
  topReferrersLimit: number,
) {
  const pageViews = events.filter((event) => event.event_type === "page_view");
  const linkClicks = events.filter((event) => event.event_type === "link_click");
  const totalViews = pageViews.length;
  const totalClicks = linkClicks.length;

  const countryCounts = new Map<string, number>();
  for (const event of pageViews) {
    if (event.country) {
      countryCounts.set(event.country, (countryCounts.get(event.country) || 0) + 1);
    }
  }

  const devices = { desktop: 0, mobile: 0, tablet: 0 };
  for (const event of pageViews) {
    if (event.device_type === "desktop" || event.device_type === "mobile" || event.device_type === "tablet") {
      devices[event.device_type]++;
    }
  }

  const referrerCounts = new Map<string, number>();
  for (const event of pageViews) {
    if (!event.referrer) continue;

    let key = event.referrer;
    try {
      key = new URL(event.referrer).hostname;
    } catch {
      key = event.referrer;
    }

    referrerCounts.set(key, (referrerCounts.get(key) || 0) + 1);
  }

  const clickMap = aggregateLinkClicks(linkClicks);
  const uniqueVisitors = new Set(
    pageViews.map((event) => event.session_hash || `${event.created_at.split("T")[0]}-${event.device_type}-${event.browser}`),
  ).size;

  return {
    totalViews,
    totalClicks,
    uniqueVisitors,
    dailyData: buildDailySeries(pageViews, days),
    topCountries: [...countryCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, topCountriesLimit)
      .map(([name, count]) => ({
        name,
        count,
        pct: totalViews > 0 ? Math.round((count / totalViews) * 100) : 0,
      })),
    devices,
    clicksByLink: links
      .map((link) => ({ ...link, clicks: clickMap.get(link.id) || 0 }))
      .sort((a, b) => b.clicks - a.clicks),
    topReferrers: [...referrerCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, topReferrersLimit),
  };
}
