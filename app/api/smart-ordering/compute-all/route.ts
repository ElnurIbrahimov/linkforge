import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";

const CRON_SECRET = process.env.CRON_SECRET;

export async function GET(request: NextRequest) {
  if (!CRON_SECRET || request.headers.get("authorization") !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id")
    .eq("smart_ordering_enabled", true);

  if (profilesError || !profiles) {
    logger.error("Smart ordering cron: failed to fetch profiles", { error: profilesError?.message });
    return NextResponse.json({ error: "Failed to fetch profiles" }, { status: 500 });
  }

  let computed = 0;
  let failed = 0;

  for (const profile of profiles) {
    const { data, error } = await supabase.rpc("compute_smart_rankings", {
      p_profile_id: profile.id,
    });

    if (error) {
      logger.error("Smart ordering cron: computation failed", { profileId: profile.id, error: error.message });
      failed++;
    } else {
      const linkIds = data && typeof data === "object" && "link_ids" in (data as Record<string, unknown>)
        ? (data as { link_ids: string[] }).link_ids
        : null;

      if (linkIds) {
        const { error: updateError } = await supabase
          .from("profiles")
          .update({ smart_link_ids: linkIds })
          .eq("id", profile.id);

        if (updateError) {
          logger.error("Smart ordering cron: failed to update smart_link_ids", { profileId: profile.id, error: updateError.message });
        }
      }

      computed++;
    }
  }

  logger.info("Smart ordering cron completed", { computed, failed, total: profiles.length });

  return NextResponse.json({
    ok: true,
    computed,
    failed,
    total: profiles.length,
  });
}