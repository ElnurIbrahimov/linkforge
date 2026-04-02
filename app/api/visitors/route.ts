import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";

export async function GET() {
  try {
    const supabase = createAdminClient();

    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .limit(1)
      .single();

    if (!profile) return NextResponse.json({ count: 0 });

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Count unique session hashes today (privacy-first unique visitors)
    // Fall back to raw event count if session_hash not populated yet
    const { data: events } = await supabase
      .from("analytics_events")
      .select("session_hash")
      .eq("profile_id", profile.id)
      .eq("event_type", "page_view")
      .gte("created_at", today.toISOString());

    if (!events || events.length === 0) return NextResponse.json({ count: 0 });

    // Count unique session hashes (or total events as fallback)
    const uniqueHashes = new Set(events.map(e => e.session_hash).filter(Boolean));
    const count = uniqueHashes.size > 0 ? uniqueHashes.size : events.length;

    return NextResponse.json({ count }, {
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
      },
    });
  } catch (error) {
    logger.error("Visitors count failed", { error: String(error) });
    return NextResponse.json({ count: 0 }, { status: 500 });
  }
}
