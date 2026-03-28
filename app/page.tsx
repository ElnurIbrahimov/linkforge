import { createClient } from "@/lib/supabase/server";
import { PublicPage } from "@/components/PublicPage";
import type { Metadata } from "next";
import type { Profile, Link, SocialLink } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .limit(1)
    .single();

  if (!profile) return { title: "LinkForge" };

  return {
    title: profile.seo_title || profile.display_name,
    description: profile.seo_description || profile.bio || "",
    openGraph: {
      title: profile.seo_title || profile.display_name,
      description: profile.seo_description || profile.bio || "",
      images: profile.og_image_url ? [profile.og_image_url] : [],
    },
    twitter: {
      card: "summary_large_image",
      title: profile.seo_title || profile.display_name,
      description: profile.seo_description || profile.bio || "",
    },
  };
}

export default async function Home() {
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .limit(1)
    .single<Profile>();

  if (!profile) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-[var(--text3)]">Setting up...</p>
      </div>
    );
  }

  const { data: links } = await supabase
    .from("links")
    .select("*")
    .eq("profile_id", profile.id)
    .eq("enabled", true)
    .order("sort_order", { ascending: true })
    .returns<Link[]>();

  const { data: socialLinks } = await supabase
    .from("social_links")
    .select("*")
    .eq("profile_id", profile.id)
    .order("sort_order", { ascending: true })
    .returns<SocialLink[]>();

  return (
    <PublicPage
      profile={profile}
      links={links || []}
      socialLinks={socialLinks || []}
    />
  );
}
