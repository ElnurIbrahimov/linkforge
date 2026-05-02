import type { MetadataRoute } from "next";
import { createReadOnlyClient } from "@/lib/supabase/readonly";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = createReadOnlyClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  const { data: profiles } = await supabase
    .from("profiles")
    .select("slug, updated_at")
    .order("updated_at", { ascending: false });

  const entries: MetadataRoute.Sitemap = [];

  if (siteUrl) {
    if (profiles && profiles.length > 0) {
      for (const p of profiles) {
        entries.push({
          url: `${siteUrl}/${p.slug}`,
          lastModified: p.updated_at ? new Date(p.updated_at) : new Date(),
          changeFrequency: "weekly",
          priority: 1,
        });
      }
    } else {
      entries.push({
        url: siteUrl,
        lastModified: new Date(),
        changeFrequency: "weekly",
        priority: 1,
      });
    }
  }

  return entries;
}