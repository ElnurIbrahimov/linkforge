import { NextRequest, NextResponse } from "next/server";
import { createReadOnlyClient } from "@/lib/supabase/readonly";
import { logger } from "@/lib/logger";

export async function GET(request: NextRequest) {
  try {
    const slug = request.nextUrl.searchParams.get("u");
    const supabase = createReadOnlyClient();

    if (!slug) {
      return NextResponse.json({ count: 0 });
    }

    const sanitizedSlug = slug.slice(0, 100).replace(/[^a-zA-Z0-9_-]/g, "");
    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("slug", sanitizedSlug)
      .maybeSingle();

    if (!profile) return NextResponse.json({ count: 0 });
    const profileId = profile.id;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { data: countData } = await supabase.rpc("count_unique_visitors", {
      p_profile_id: profileId,
      p_date: today.toISOString(),
    });

    const count = Array.isArray(countData) && countData[0]?.count !== undefined
      ? Number(countData[0].count)
      : 0;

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