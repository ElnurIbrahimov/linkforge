import { getAuthProfile } from "@/lib/supabase/auth";
import { DashboardContent } from "@/components/admin/DashboardContent";
import { ANALYTICS_DAYS, TOP_LINKS_LIMIT } from "@/lib/constants";
import { aggregateDashboardMetrics } from "@/lib/analytics";

interface DashboardRpcMetrics {
  totalViews?: number;
  totalClicks?: number;
  ctr?: number;
  viewChange?: number | null;
  clickChange?: number | null;
  ctrChange?: number | null;
  dailyData?: number[];
  topLinks?: { id: string; title: string; icon: string; clicks: number }[];
}

export default async function DashboardPage() {
  const { supabase, profile } = await getAuthProfile();
  const onboarding = {
    hasSeo: Boolean(profile.seo_title || profile.seo_description),
    hasCustomAppearance: Boolean(
      profile.theme !== "midnight" ||
      profile.font !== "outfit" ||
      profile.button_style !== "rounded" ||
      profile.custom_accent ||
      profile.custom_bg
    ),
    linkCount: 0,
    socialCount: 0,
  };

  const { data: rpcMetrics, error: rpcError } = await supabase.rpc("get_dashboard_metrics", {
    p_profile_id: profile.id,
    p_days: ANALYTICS_DAYS,
    p_top_links: TOP_LINKS_LIMIT,
  });

  const [{ count: socialCount }, { count: linkCount }] = await Promise.all([
    supabase
      .from("social_links")
      .select("*", { count: "exact", head: true })
      .eq("profile_id", profile.id),
    supabase
      .from("links")
      .select("*", { count: "exact", head: true })
      .eq("profile_id", profile.id),
  ]);

  onboarding.socialCount = socialCount ?? 0;
  onboarding.linkCount = linkCount ?? 0;

  if (!rpcError && rpcMetrics) {
    const metrics = rpcMetrics as DashboardRpcMetrics;

    return (
      <DashboardContent
        viewCount={Number(metrics.totalViews ?? 0)}
        clickCount={Number(metrics.totalClicks ?? 0)}
        ctr={Number(metrics.ctr ?? 0).toFixed(1)}
        viewChange={metrics.viewChange === null || metrics.viewChange === undefined ? null : String(metrics.viewChange)}
        clickChange={metrics.clickChange === null || metrics.clickChange === undefined ? null : String(metrics.clickChange)}
        ctrChange={metrics.ctrChange === null || metrics.ctrChange === undefined ? null : String(metrics.ctrChange)}
        dailyData={Array.isArray(metrics.dailyData) ? metrics.dailyData.map((value) => Number(value)) : []}
        topLinks={Array.isArray(metrics.topLinks) ? metrics.topLinks : []}
        onboarding={onboarding}
      />
    );
  }

  const twentyEightDaysAgo = new Date();
  twentyEightDaysAgo.setDate(twentyEightDaysAgo.getDate() - ANALYTICS_DAYS * 2);
  const since = twentyEightDaysAgo.toISOString();

  const [
    { data: events },
    { data: links },
  ] = await Promise.all([
    supabase
      .from("analytics_events")
      .select("event_type, link_id, created_at")
      .eq("profile_id", profile.id)
      .gte("created_at", since),
    supabase
      .from("links")
      .select("id, title, icon")
      .eq("profile_id", profile.id),
  ]);

  const metrics = aggregateDashboardMetrics(events || [], links || [], ANALYTICS_DAYS, TOP_LINKS_LIMIT);

  return (
    <DashboardContent
      viewCount={metrics.totalViews}
      clickCount={metrics.totalClicks}
      ctr={metrics.ctr}
      viewChange={metrics.viewChange}
      clickChange={metrics.clickChange}
      ctrChange={metrics.ctrChange}
      dailyData={metrics.dailyData}
      topLinks={metrics.topLinks}
      onboarding={onboarding}
    />
  );
}
