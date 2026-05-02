// DEPRECATED: This endpoint is no longer used.
// Per-segment ordering is now served directly from app/[slug]/page.tsx
// via get_smart_ranked_links RPC. This endpoint may be removed in a future release.
// Keeping it for backwards compatibility in case any external consumers reference it.

import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDeviceType } from "@/lib/analytics";
import { buildSegmentKey } from "@/lib/smart-ordering";

export async function GET(request: NextRequest) {
  return NextResponse.json(
    { error: "Deprecated endpoint — per-segment ordering is now served from the public profile page" },
    { status: 410 }
  );
}