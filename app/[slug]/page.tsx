import { PublicPageShell } from "@/components/PublicPageShell";
import { PageViewTracker } from "@/components/PageViewTracker";
import type { Metadata } from "next";
import Script from "next/script";
import { createReadOnlyClient } from "@/lib/supabase/readonly";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDeviceType } from "@/lib/analytics";
import { buildSegmentKey, getSmartRankingParams, thompsonSort } from "@/lib/smart-ordering";

export const revalidate = 300;

interface Props {
  params: Promise<{ slug: string }>;
}

async function getProfile(slug: string) {
  const supabase = createReadOnlyClient();
  return supabase
    .from("profiles")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { data: profile } = await getProfile(slug);

  if (!profile) return { title: "LinkForge" };

  const canonicalUrl = process.env.NEXT_PUBLIC_SITE_URL
    ? `${process.env.NEXT_PUBLIC_SITE_URL}/${slug}`
    : undefined;

  return {
    title: profile.seo_title || `${profile.display_name} — LinkForge`,
    description: profile.seo_description || `${profile.display_name}'s link page`,
    ...(canonicalUrl && { alternates: { canonical: canonicalUrl } }),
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

export default async function SlugPage({ params }: Props) {
  const { slug } = await params;
  const { data: profile } = await getProfile(slug);

  if (!profile) redirect("/setup");

  const headersList = await headers();
  const userAgent = headersList.get("user-agent") || "";
  const country = headersList.get("x-vercel-ip-country") || "*";
  const hour = new Date().getHours();
  const smartOrderingEnabled = profile?.smart_ordering_enabled ?? false;
  const segmentKey = smartOrderingEnabled
    ? buildSegmentKey(getDeviceType(userAgent), country, hour)
    : null;

  if (smartOrderingEnabled) {
    (await headers()).set("Cache-Control", "no-store");
  } else {
    (await headers()).set("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  }

  const now = new Date().toISOString();
  const supabase = createReadOnlyClient();

  const [linksResult, smartLinks] = await Promise.all([
    supabase
      .from("links")
      .select("*")
      .eq("profile_id", profile.id)
      .eq("enabled", true)
      .or(`starts_at.is.null,starts_at.lte.${now}`)
      .or(`expires_at.is.null,expires_at.gte.${now}`)
      .order("sort_order", { ascending: true }),
    segmentKey ? getSmartRankingParams(profile.id, segmentKey) : Promise.resolve([]),
  ]);

  const { data: links, error: linksError } = linksResult;

  const { data: socialLinks } = await supabase
    .from("social_links")
    .select("*")
    .eq("profile_id", profile.id)
    .order("sort_order", { ascending: true });

  let orderedLinks: typeof links = links || [];

  if (smartLinks.length > 0) {
    const sampledLinks = profile?.smart_ordering_enabled ? thompsonSort(smartLinks) : smartLinks;
    const smartLinkIds = sampledLinks.map(l => l.id);
    const idOrder = new Map(smartLinkIds.map((id, idx) => [id, idx] as [string, number]));
    const linkItems = (orderedLinks as Array<typeof orderedLinks[0] & { link_type: string }>)
      .filter((l) => l.link_type === "link");
    const headerItems = (orderedLinks as Array<typeof orderedLinks[0] & { link_type: string }>)
      .filter((l) => l.link_type !== "link");

    linkItems.sort((a, b) => {
      const aPos = idOrder.get(a.id) ?? 99999;
      const bPos = idOrder.get(b.id) ?? 99999;
      return aPos - bPos;
    });

    if (headerItems.length === 0) {
      orderedLinks = linkItems;
    } else {
      const originalOrder = [...(orderedLinks as Array<typeof orderedLinks[0] & { sort_order: number }>)].sort(
        (a, b) => a.sort_order - b.sort_order
      );
      const result: typeof orderedLinks = [];
      let linkIdx = 0;
      for (const item of originalOrder) {
        if (item.link_type !== "link") {
          result.push(item);
        } else if (linkIdx < linkItems.length) {
          result.push(linkItems[linkIdx]);
          linkIdx++;
        }
      }
      while (linkIdx < linkItems.length) {
        result.push(linkItems[linkIdx]);
        linkIdx++;
      }
      orderedLinks = result;
    }
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name: profile.display_name,
      description: profile.bio || undefined,
      image: profile.avatar_url || undefined,
      sameAs: (socialLinks || []).map((s: { url: string }) => s.url),
    },
    hasPart: {
      "@type": "ItemList",
      itemListElement: (links || [])
        .filter((l: { link_type: string }) => l.link_type === "link")
        .map((l: { title: string; url: string }, i: number) => ({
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
      <PageViewTracker slug={slug} profileId={profile.id} />
      <PublicPageShell
        profile={profile}
        links={orderedLinks}
        socialLinks={socialLinks || []}
        slug={slug}
        smartOrderingActive={smartLinks.length > 0}
        segmentKey={smartLinks.length > 0 ? segmentKey : null}
      />
      {profile?.ga_tracking_id && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${profile.ga_tracking_id}`}
            strategy="afterInteractive"
          />
          <Script id="google-analytics" strategy="afterInteractive">
            {`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${profile.ga_tracking_id}');`}
          </Script>
        </>
      )}
      {profile?.fb_pixel_id && (
        <>
          <Script id="facebook-pixel" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod.apply(n,arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${profile.fb_pixel_id}');fbq('track','PageView');`}
          </Script>
          <noscript>
            <img height="1" width="1" style={{ display: "none" }}
              src={`https://www.facebook.com/tr?id=${profile.fb_pixel_id}&ev=PageView&noscript=1`}
            />
          </noscript>
        </>
      )}
    </>
  );
}
