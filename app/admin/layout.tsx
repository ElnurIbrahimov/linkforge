import { AdminShell } from "@/components/AdminShell";
import { getAuthProfile } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { supabase, profile } = await getAuthProfile();

  const { data: links } = await supabase
    .from("links")
    .select("*")
    .eq("profile_id", profile.id)
    .eq("enabled", true)
    .order("sort_order", { ascending: true });

  const { data: socialLinks } = await supabase
    .from("social_links")
    .select("*")
    .eq("profile_id", profile.id)
    .order("sort_order", { ascending: true });

  return (
    <AdminShell
      profile={profile}
      links={links || []}
      socialLinks={socialLinks || []}
    >
      {children}
    </AdminShell>
  );
}
