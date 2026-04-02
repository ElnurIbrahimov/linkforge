import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  // Single-user app — the public page is the only crawlable URL.
  // The domain will be the custom domain or Vercel deployment URL.
  return [
    {
      url: "/",
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
  ];
}
