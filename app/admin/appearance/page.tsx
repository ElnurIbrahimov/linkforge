import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { AppearanceEditor } from "@/components/admin/AppearanceEditor";

export default async function AppearancePage() {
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

  return <AppearanceEditor profile={profile} />;
}
