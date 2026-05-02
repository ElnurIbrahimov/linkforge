// DEPRECATED: This endpoint is no longer used.
// Per-segment ordering is now served directly from app/[slug]/page.tsx
// via get_smart_ranked_links RPC. This endpoint may be removed in a future release.
// Keeping it for backwards compatibility in case any external consumers reference it.

import { NextRequest, NextResponse } from "next/server";
import { createReadOnlyClient } from "@/lib/supabase/readonly";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDeviceType } from "@/lib/analytics";
import { buildSegmentKey } from "@/lib/smart-ordering";

export async function GET(request: NextRequest) {
  const rawSlug = request.nextUrl.searchParams.get("u");
  const slug = rawSlug ? rawSlug.slice(0, 100).replace(/[^a-zA-Z0-9_-]/g, "") : null;

  const supabase = createReadOnlyClient();

  const profileQuery = slug
    ? supabase.from("profiles").select("id, smart_ordering_enabled").eq("slug", slug).maybeSingle()
    : supabase.from("profiles").select("id, smart_ordering_enabled").limit(1).maybeSingle();

  const { data: profile, error: profileError } = await profileQuery;

  if (profileError || !profile) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  if (!profile.smart_ordering_enabled) {
    return NextResponse.json({ smart_ordering: false, link_ids: [] });
  }

  const userAgent = request.headers.get("user-agent") || "";
  const country = request.headers.get("x-vercel-ip-country") || "*";
  const deviceType = getDeviceType(userAgent);
  const hour = new Date().getHours();
  const segmentKey = buildSegmentKey(deviceType, country, hour);

  const adminClient = createAdminClient();
  const { data: smartLinks, error } = await adminClient.rpc("get_smart_ranked_links", {
    p_profile_id: profile.id,
    p_segment_key: segmentKey,
  });

  if (error || !smartLinks) {
    return NextResponse.json({ smart_ordering: true, link_ids: [], segment: segmentKey });
  }

  const linkIds = smartLinks.map((sl: { id: string }) => sl.id);

  return NextResponse.json(
    {
      smart_ordering: true,
      link_ids: linkIds,
      segment: segmentKey,
    },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}