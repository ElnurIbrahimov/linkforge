import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthProfile } from "@/lib/supabase/auth";
import { logger } from "@/lib/logger";

export async function POST() {
  const { profile } = await getAuthProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const adminClient = createAdminClient();

  const { data, error } = await adminClient.rpc("compute_smart_rankings", {
    p_profile_id: profile.id,
  });

  if (error) {
    logger.error("Smart ordering computation failed", { error: error.message, profileId: profile.id });
    return NextResponse.json({ error: "Computation failed" }, { status: 500 });
  }

  logger.info("Smart ordering computed", { profileId: profile.id, result: data });

  return NextResponse.json({ ok: true, result: data });
}