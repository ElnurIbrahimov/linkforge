import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthProfile } from "@/lib/supabase/auth";
import { getSmartOrderingStats } from "@/lib/smart-ordering";

export async function GET() {
  const { profile } = await getAuthProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const stats = await getSmartOrderingStats(profile.id);
  return NextResponse.json(stats);
}