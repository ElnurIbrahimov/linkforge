"use client";

import { useEffect } from "react";

interface Props {
  slug: string;
  profileId: string;
  decisionToken?: string;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
}

export function PageViewTracker({ slug, profileId, decisionToken, utmSource, utmMedium, utmCampaign }: Props) {
  useEffect(() => {
    const trackUrl = `/api/track?u=${encodeURIComponent(slug)}`;
    const payload: Record<string, unknown> = { event_type: "page_view" };
    if (decisionToken) payload.decision_token = decisionToken;
    if (utmSource) payload.utm_source = utmSource;
    if (utmMedium) payload.utm_medium = utmMedium;
    if (utmCampaign) payload.utm_campaign = utmCampaign;
    navigator.sendBeacon(trackUrl, JSON.stringify(payload));
  }, [slug, decisionToken, utmSource, utmMedium, utmCampaign]);

  return null;
}