import { getAuthProfile } from "@/lib/supabase/auth";
import { SettingsEditor } from "@/components/admin/SettingsEditor";

export default async function SettingsPage() {
  const { supabase, profile } = await getAuthProfile();

  const { data: emails } = await supabase
    .from("collected_emails")
    .select("*")
    .eq("profile_id", profile.id)
    .order("created_at", { ascending: false });

  return <SettingsEditor profile={profile} collectedEmails={emails || []} />;
}
