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

    const { data: countData } = await supabase.rpc("count_unique_visitors", {
      p_profile_id: profile.id,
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
