"use client";

import { useEffect } from "react";

interface Props {
  slug: string;
  profileId: string;
}

export function PageViewTracker({ slug, profileId }: Props) {
  useEffect(() => {
    const trackUrl = `/api/track?u=${encodeURIComponent(slug)}`;
    navigator.sendBeacon(trackUrl, JSON.stringify({ event_type: "page_view" }));
  }, [slug]);

  return null;
}