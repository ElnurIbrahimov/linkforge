import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";
import { precomputeRankingsForProfile } from "@/lib/precompute-rankings";
import { incCounter } from "@/lib/metrics";
import type { SmartLinkParam } from "@/lib/smart-ordering";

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
      incCounter("smart_ordering_precompute_total", { status: "failed" });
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

      const { data: profileData } = await supabase
        .from("profiles")
        .select("smart_weight_click, smart_weight_verified_email, smart_weight_conversion")
        .eq("id", profile.id)
        .single();

      if (profileData) {
        const { data: linkParams } = await supabase.rpc("get_smart_ranking_params", {
          p_profile_id: profile.id,
          p_segment_key: "*|*|*",
        });

        if (linkParams && Array.isArray(linkParams)) {
          await precomputeRankingsForProfile(
            profile.id,
            linkParams as SmartLinkParam[],
            profileData.smart_weight_click ?? 1.0,
            profileData.smart_weight_verified_email ?? 0.1,
            profileData.smart_weight_conversion ?? 1.0
          );
        }
      }

      computed++;
      incCounter("smart_ordering_precompute_total", { status: "success" });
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