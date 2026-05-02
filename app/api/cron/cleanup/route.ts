import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { computeSmartRankings } from "@/lib/smart-ordering";
import { logger } from "@/lib/logger";

const CRON_SECRET = process.env.CRON_SECRET;

export async function POST(request: Request) {
  if (!CRON_SECRET || request.headers.get("authorization") !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();

  // Single RPC call handles all cleanup operations with per-profile retention
  const { data, error } = await supabase.rpc("run_daily_cleanup");

  if (error) {
    logger.error("Daily cleanup failed", { error: error.message });
    return NextResponse.json({ error: "Cleanup failed" }, { status: 500 });
  }

  // Pre-compute smart ordering for all profiles with it enabled
  let smartOrderingsComputed = 0;
  try {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id")
      .eq("smart_ordering_enabled", true);

    if (profiles && profiles.length > 0) {
      for (const p of profiles) {
        try {
          const result = await computeSmartRankings(p.id);
          if (result && typeof result === "object" && 'link_ids' in (result as Record<string, unknown>)) {
            await supabase
              .from("profiles")
              .update({ smart_link_ids: (result as { link_ids: string[] }).link_ids })
              .eq("id", p.id);
            smartOrderingsComputed++;
          }
        } catch (err) {
          logger.warn("Smart ranking computation failed for profile", { profileId: p.id, error: String(err) });
        }
      }
    }
  } catch (err) {
    logger.error("Smart ordering batch failed", { error: String(err) });
  }

  logger.info("Daily cleanup completed", { results: data });

  return NextResponse.json({ 
    ok: true, 
    results: {
      analytics_purged: data?.analytics_purged ?? 0,
      webhooks_deleted: data?.webhooks_deleted ?? 0,
      rate_limits_deleted: data?.rate_limits_deleted ?? 0,
      smart_orderings_computed: smartOrderingsComputed,
    }
  });
}