import { PublicPage } from "@/components/PublicPage";
import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const supabase = createAdminClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("seo_title, seo_description, og_image_url, display_name")
    .limit(1)
    .single();

  if (!profile) return { title: "LinkForge" };

  const canonicalUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://linkforge.app";

  return {
    title: profile.seo_title || `${profile.display_name} — LinkForge`,
    description: profile.seo_description || `${profile.display_name}'s link page`,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: profile.seo_title || profile.display_name,
      description: profile.seo_description || undefined,
      images: [{ url: profile.og_image_url || "/api/og", width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title: profile.seo_title || profile.display_name,
      description: profile.seo_description || undefined,
      images: [{ url: profile.og_image_url || "/api/og", width: 1200, height: 630 }],
    },
  };
}

export default async function Home() {
  const supabase = createAdminClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .limit(1)
    .single();

  // No profile yet — redirect to setup
  if (!profile) redirect("/setup");

  const now = new Date().toISOString();

  const { data: links } = await supabase
    .from("links")
    .select("*")
    .eq("profile_id", profile.id)
    .eq("enabled", true)
    .or(`starts_at.is.null,starts_at.lte.${now}`)
    .or(`expires_at.is.null,expires_at.gte.${now}`)
    .order("sort_order", { ascending: true });

  const { data: socialLinks } = await supabase
    .from("social_links")
    .select("*")
    .eq("profile_id", profile.id)
    .order("sort_order", { ascending: true });

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name: profile.display_name,
      description: profile.bio || undefined,
      image: profile.avatar_url || undefined,
      sameAs: (socialLinks || []).map((s) => s.url),
    },
    hasPart: {
      "@type": "ItemList",
      itemListElement: (links || [])
        .filter((l) => l.link_type === "link")
        .map((l, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: l.title,
          url: l.url,
        })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PublicPage
        profile={profile}
        links={links || []}
        socialLinks={socialLinks || []}
      />
    </>
  );
}
