import { getAuthProfile } from "@/lib/supabase/auth";
import { AppearanceEditor } from "@/components/admin/AppearanceEditor";

export default async function AppearancePage() {
  const { supabase, profile } = await getAuthProfile();

  const [{ data: links }, { data: socialLinks }] = await Promise.all([
    supabase
      .from("links")
      .select("*")
      .eq("profile_id", profile.id)
      .eq("enabled", true)
      .order("sort_order", { ascending: true }),
    supabase
      .from("social_links")
      .select("*")
      .eq("profile_id", profile.id)
      .order("sort_order", { ascending: true }),
  ]);

  return <AppearanceEditor profile={profile} links={links || []} socialLinks={socialLinks || []} />;
}
