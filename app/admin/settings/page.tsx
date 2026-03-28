import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { SettingsEditor } from "@/components/admin/SettingsEditor";

export default async function SettingsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", user.id)
    .single();

  if (!profile) return null;

  const { data: emails } = await supabase
    .from("collected_emails")
    .select("*")
    .eq("profile_id", profile.id)
    .order("created_at", { ascending: false });

  return <SettingsEditor profile={profile} collectedEmails={emails || []} />;
}
