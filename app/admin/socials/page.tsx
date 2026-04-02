import { getAuthProfile } from "@/lib/supabase/auth";
import { SocialsManager } from "@/components/admin/SocialsManager";

export default async function SocialsPage() {
  const { supabase, profile } = await getAuthProfile();

  const { data: socialLinks } = await supabase
    .from("social_links")
    .select("*")
    .eq("profile_id", profile.id)
    .order("sort_order", { ascending: true });

  return <SocialsManager profileId={profile.id} initialSocialLinks={socialLinks || []} />;
}
