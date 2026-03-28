import { createClient } from "@/lib/supabase/server";
import { AppearanceEditor } from "@/components/admin/AppearanceEditor";

export default async function AppearancePage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", user!.id)
    .single();

  if (!profile) return null;

  return <AppearanceEditor profile={profile} />;
}
