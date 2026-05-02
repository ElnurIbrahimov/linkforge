import { getAuthProfile } from "@/lib/supabase/auth";
import { AnalyticsDashboard } from "@/components/admin/AnalyticsDashboard";
import { TOP_COUNTRIES_LIMIT, TOP_REFERRERS_LIMIT, ANALYTICS_DAYS } from "@/lib/constants";
import { aggregateAnalyticsMetrics } from "@/lib/analytics";

interface AnalyticsRpcMetrics {
  totalViews?: number;
  totalClicks?: number;
  uniqueVisitors?: number;
  dailyData?: number[];
  topCountries?: { name: string; count: number; pct: number }[];
  devices?: { desktop?: number; mobile?: number; tablet?: number };
  clicksByLink?: { id: string; title: string; icon: string; clicks: number }[];
  topReferrers?: { host: string; count: number }[];
}

export default async function AnalyticsPage() {
  const { supabase, profile } = await getAuthProfile();

  const { data: rpcMetrics, error: rpcError } = await supabase.rpc("get_analytics_metrics", {
    p_profile_id: profile.id,
    p_window_days: ANALYTICS_DAYS,
    p_chart_days: ANALYTICS_DAYS,
    p_top_countries: TOP_COUNTRIES_LIMIT,
    p_top_referrers: TOP_REFERRERS_LIMIT,
  });

  if (!rpcError && rpcMetrics) {
    const metrics = rpcMetrics as AnalyticsRpcMetrics;

    return (
      <AnalyticsDashboard
        viewCount={Number(metrics.totalViews ?? 0)}
        clickCount={Number(metrics.totalClicks ?? 0)}
        uniqueVisitors={Number(metrics.uniqueVisitors ?? 0)}
        dailyData={Array.isArray(metrics.dailyData) ? metrics.dailyData.map((value) => Number(value)) : []}
        topCountries={Array.isArray(metrics.topCountries) ? metrics.topCountries : []}
        devices={{
          desktop: Number(metrics.devices?.desktop ?? 0),
          mobile: Number(metrics.devices?.mobile ?? 0),
          tablet: Number(metrics.devices?.tablet ?? 0),
        }}
        clicksByLink={Array.isArray(metrics.clicksByLink) ? metrics.clicksByLink : []}
        topReferrers={Array.isArray(metrics.topReferrers) ? metrics.topReferrers.map((item) => [item.host, Number(item.count)] as [string, number]) : []}
        smartOrderingEnabled={profile.smart_ordering_enabled}
      />
    );
  }

  const windowEnd = new Date();
  windowEnd.setDate(windowEnd.getDate() - ANALYTICS_DAYS * 2);
  const since = windowEnd.toISOString();

  // --- Server-side aggregation queries (fetch only needed columns) ---

  const [
    { data: events },
    { data: links },
  ] = await Promise.all([
    supabase
      .from("analytics_events")
      .select("event_type, link_id, referrer, country, device_type, browser, created_at, session_hash")
      .eq("profile_id", profile.id)
      .gte("created_at", since),
    supabase
      .from("links")
      .select("id, title, icon")
      .eq("profile_id", profile.id),
  ]);

  const metrics = aggregateAnalyticsMetrics(
    events || [],
    links || [],
    ANALYTICS_DAYS,
    TOP_COUNTRIES_LIMIT,
    TOP_REFERRERS_LIMIT,
  );

  return (
    <AnalyticsDashboard
      viewCount={metrics.totalViews}
      clickCount={metrics.totalClicks}
      uniqueVisitors={metrics.uniqueVisitors}
      dailyData={metrics.dailyData}
      topCountries={metrics.topCountries}
      devices={metrics.devices}
      clicksByLink={metrics.clicksByLink}
      topReferrers={metrics.topReferrers}
      smartOrderingEnabled={profile.smart_ordering_enabled}
    />
  );
}
