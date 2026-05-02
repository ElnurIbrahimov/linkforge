import { getAuthProfile } from "@/lib/supabase/auth";
import { AdminLayoutClient } from "@/components/admin/AdminLayoutClient";
import { ErrorBoundary } from "@/components/ErrorBoundary";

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
    <ErrorBoundary>
      <AdminLayoutClient
        profile={profile}
        links={links || []}
        socialLinks={socialLinks || []}
      >
        {children}
      </AdminLayoutClient>
    </ErrorBoundary>
  );
}
