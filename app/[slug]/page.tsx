import { PublicPageShell } from "@/components/PublicPageShell";
import { PageViewTracker } from "@/components/PageViewTracker";
import type { Metadata } from "next";
import Script from "next/script";
import { createReadOnlyClient } from "@/lib/supabase/readonly";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDeviceType } from "@/lib/analytics";
import { getSmartRankingParams, thompsonSort, valueAwareThompsonSort, ucb1Sort, epsilonGreedySelect, type SmartLinkParam } from "@/lib/smart-ordering";
import { validateGAId, validateFBPixelId } from "@/lib/sanitize";
import { buildContextKey } from "@/lib/context-key";
import {
  buildDecisionKey,
  buildDecisionToken,
  buildClickToken,
  type DecisionTokenPayload,
} from "@/lib/ranking-decision-token";


export const revalidate = 300;

const SORT_MODE = (process.env.SMART_SORT_MODE ?? "thompson") as "thompson" | "ucb1" | "epsilon_greedy";

type SmartLinkWithWeights = SmartLinkParam & { weightClick: number; weightVerifiedEmail: number; weightConversion: number };

function getSortedLinks(links: SmartLinkParam[], weights: { click: number; email: number; conversion: number }): SmartLinkParam[] {
  switch (SORT_MODE) {
    case "ucb1":
      return ucb1Sort(links);
    case "epsilon_greedy": {
      const totalVisits = links.reduce((s, l) => s + l.alpha + l.beta, 0);
      const armsWithVisits = links.map(l => ({
        id: l.id,
        alpha: l.alpha,
        beta: l.beta,
        visits: l.alpha + l.beta - 2,
      }));
      const bestId = epsilonGreedySelect(armsWithVisits, 0.1, totalVisits);
      const thompsonSorted = valueAwareThompsonSort(links, weights.click, weights.email, weights.conversion);
      const bestIdx = thompsonSorted.findIndex(l => l.id === bestId);
      if (bestIdx > 0) {
        const [best] = thompsonSorted.splice(bestIdx, 1);
        thompsonSorted.unshift(best);
      }
      return thompsonSorted;
    }
    default:
      return valueAwareThompsonSort(links, weights.click, weights.email, weights.conversion);
  }
}

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

async function getProfile(slug: string) {
  const supabase = createReadOnlyClient();
  return supabase
    .from("profiles")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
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

export default async function SlugPage({ params, searchParams: searchParamsPromise }: Props) {
  const { slug } = await params;
  const searchParams = await searchParamsPromise;
  const { data: profile } = await getProfile(slug);

  if (!profile) redirect("/setup");

  const headersList = await headers();
  const userAgent = headersList.get("user-agent") || "";
  const country = headersList.get("x-vercel-ip-country") || "*";
  const hour = new Date().getHours();
  const smartOrderingEnabled = profile?.smart_ordering_enabled ?? false;
  const referrer = typeof searchParams?.referrer === "string" ? searchParams.referrer : null;
  const utmSource = typeof searchParams?.utm_source === "string" ? searchParams.utm_source : null;
  const utmMedium = typeof searchParams?.utm_medium === "string" ? searchParams.utm_medium : null;
  const utmCampaign = typeof searchParams?.utm_campaign === "string" ? searchParams.utm_campaign : null;

  const contextKey = buildContextKey(getDeviceType(userAgent), country, hour, referrer, utmSource);
  const decisionKey = buildDecisionKey(profile.id, slug, contextKey);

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
    getSmartRankingParams(profile.id, contextKey),
  ]);

  const { data: links, error: linksError } = linksResult;

  const { data: socialLinks } = await supabase
    .from("social_links")
    .select("*")
    .eq("profile_id", profile.id)
    .order("sort_order", { ascending: true });

  const rankedSmartLinks = smartLinks.length > 0
    ? getSortedLinks(smartLinks, {
        click: profile.smart_weight_click,
        email: profile.smart_weight_verified_email,
        conversion: profile.smart_weight_conversion,
      })
    : smartLinks;

  let orderedLinks: typeof links = links || [];

  if (smartLinks.length > 0) {
    const sampledLinks = profile?.smart_ordering_enabled ? rankedSmartLinks : smartLinks;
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

  const linkIds = orderedLinks
    .filter((l: { link_type: string }) => l.link_type === "link")
    .map((l: { id: string }) => l.id);
  const positions = linkIds.map((_: string, i: number) => i);
  const issuedAt = Date.now();

  const decisionPayload: DecisionTokenPayload = {
    profile_id: profile.id,
    slug,
    decision_key: decisionKey,
    context_key: contextKey,
    link_ids: linkIds,
    positions,
    issued_at: issuedAt,
  };

  const decisionToken = buildDecisionToken(decisionPayload);

  const clickTokens = linkIds.map((linkId: string, i: number) =>
    buildClickToken({
      profile_id: profile.id,
      slug,
      decision_key: decisionKey,
      link_id: linkId,
      position: i,
      issued_at: issuedAt,
    })
  );

  const linkClickTokens = new Map<string, string>();
  (orderedLinks as Array<{ id: string; link_type: string }>)
    .filter((l) => l.link_type === "link")
    .forEach((l: { id: string }, i: number) => {
      linkClickTokens.set(l.id, clickTokens[i] ?? "");
    });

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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c').replace(/]]>/g, ']]\\u003e') }}
      />
      <PageViewTracker
        slug={slug}
        profileId={profile.id}
        decisionToken={decisionToken}
        utmSource={utmSource}
        utmMedium={utmMedium}
        utmCampaign={utmCampaign}
      />
      <PublicPageShell
        profile={profile}
        links={orderedLinks}
        socialLinks={socialLinks || []}
        slug={slug}
        smartOrderingActive={smartLinks.length > 0}
        segmentKey={smartLinks.length > 0 ? contextKey : null}
        decisionToken={decisionToken}
        clickTokens={linkClickTokens}
      />
      {profile?.ga_tracking_id && validateGAId(profile.ga_tracking_id) && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${validateGAId(profile.ga_tracking_id)}`}
            strategy="afterInteractive"
          />
          <Script id="google-analytics" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${validateGAId(profile.ga_tracking_id)}');`}
          </Script>
        </>
      )}
      {profile?.fb_pixel_id && validateFBPixelId(profile.fb_pixel_id) && (
        <>
          <Script id="facebook-pixel" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod.apply(n,arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${validateFBPixelId(profile.fb_pixel_id)}');fbq('track','PageView');`}
          </Script>
          <noscript>
            <img height="1" width="1" style={{ display: "none" }}
              src={`https://www.facebook.com/tr?id=${validateFBPixelId(profile.fb_pixel_id)}&ev=PageView&noscript=1`}
            />
          </noscript>
        </>
      )}
    </>
  );
}
