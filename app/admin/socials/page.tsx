import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { SocialsManager } from "@/components/admin/SocialsManager";

export default async function SocialsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("user_id", user.id)
    .single();

  if (!profile) return null;

  const { data: socialLinks } = await supabase
    .from("social_links")
    .select("*")
    .eq("profile_id", profile.id)
    .order("sort_order", { ascending: true });

  return <SocialsManager profileId={profile.id} initialSocialLinks={socialLinks || []} />;
}
