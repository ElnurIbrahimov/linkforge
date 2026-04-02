import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

const CRON_SECRET = process.env.CRON_SECRET;

export async function POST(request: Request) {
  if (!CRON_SECRET || request.headers.get("authorization") !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const results: Record<string, number> = {};

  const { data: archiveCheck } = await supabase.rpc("pg_table_exists", {
    table_name: "analytics_events_archive",
  });

  if (archiveCheck) {
    const { data: archived } = await supabase.rpc("archive_old_analytics_events", {
      retention_days: 90,
    });
    results.archived = Number(archived ?? 0);

    const { data: deleted } = await supabase.rpc("cleanup_old_analytics_events", {
      retention_days: 90,
    });
    results.deleted = Number(deleted ?? 0);
  }

  const { data: rateLimitsDeleted } = await supabase
    .from("request_rate_limits")
    .delete()
    .lt("updated_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
  results.rateLimitsDeleted = Array.isArray(rateLimitsDeleted) ? rateLimitsDeleted.length : 0;

  const { data: webhooksDeleted } = await supabase
    .from("webhook_queue")
    .delete()
    .gte("attempts", 5);
  results.webhooksDeleted = Array.isArray(webhooksDeleted) ? webhooksDeleted.length : 0;

  return NextResponse.json({ ok: true, results });
}