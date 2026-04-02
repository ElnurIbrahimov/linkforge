import { getAuthProfile } from "@/lib/supabase/auth";
import { LinksManager } from "@/components/admin/LinksManager";
import { aggregateLinkClicks } from "@/lib/analytics";

export default async function LinksPage() {
  const { supabase, profile } = await getAuthProfile();

  const [{ data: links }, { data: clickEvents }] = await Promise.all([
    supabase
      .from("links")
      .select("*")
      .eq("profile_id", profile.id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("analytics_events")
      .select("link_id")
      .eq("profile_id", profile.id)
      .eq("event_type", "link_click")
      .not("link_id", "is", null),
  ]);

  const clickMap = Object.fromEntries(aggregateLinkClicks(clickEvents || []));

  return <LinksManager profileId={profile.id} initialLinks={links || []} clickCounts={clickMap} />;
}
