import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";
import { computeATE, buildOutcomeRecords } from "@/lib/causal/ate";

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const adminClient = createAdminClient();

  const { data: profiles } = await adminClient
    .from("profiles")
    .select("id")
    .limit(100);

  if (!profiles || profiles.length === 0) {
    return NextResponse.json({ computed: 0, message: "No profiles to process" });
  }

  let processed = 0;
  let effectsComputed = 0;

  for (const profile of profiles) {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const { data: recentInterventions } = await adminClient
      .from("interventions")
      .select("id, intervention_type, target_id, created_at")
      .eq("profile_id", profile.id)
      .gte("created_at", weekAgo)
      .order("created_at", { ascending: false })
      .limit(50);

    if (!recentInterventions || recentInterventions.length === 0) continue;

    const linkChanges = recentInterventions.filter(i =>
      ["link_add", "link_delete", "link_title_change", "link_url_change", "link_toggle"].includes(i.intervention_type)
    );

    for (const change of linkChanges) {
      const linkId = change.target_id;
      if (!linkId) continue;

      const hour = new Date(change.created_at).getHours();

      const { data: clickData } = await adminClient
        .from("analytics_events")
        .select("device_type, country, created_at")
        .eq("profile_id", profile.id)
        .eq("link_id", linkId)
        .eq("event_type", "link_click")
        .gte("created_at", weekAgo);

      const { data: viewData } = await adminClient
        .from("analytics_events")
        .select("device_type, country, created_at")
        .eq("profile_id", profile.id)
        .eq("link_id", linkId)
        .eq("event_type", "page_view")
        .gte("created_at", weekAgo);

      if (!clickData || !viewData) continue;

      const clicks = clickData.length;
      const views = viewData.length;
      const deviceType = clickData[0]?.device_type || "desktop";
      const country = clickData[0]?.country || "*";

      const { treated, control } = buildOutcomeRecords(linkId, clicks, views, deviceType, country, hour);

      if (treated.length < 5 || control.length < 5) continue;

      const result = computeATE(treated, control);

      const { error } = await adminClient
        .from("causal_effects")
        .insert({
          profile_id: profile.id,
          intervention_id: change.id,
          metric: "ctr",
          ate: result.ate,
          ci_lower: result.ci_lower,
          ci_upper: result.ci_upper,
          p_value: result.p_value,
          control_sample_size: result.control_sample_size,
          treatment_sample_size: result.treatment_sample_size,
          confoundedness_score: result.confoundedness_score,
        });

      if (!error) effectsComputed++;
    }

    processed++;
  }

  logger.info("Causal compute completed", { processed, effects_computed: effectsComputed });

  return NextResponse.json({
    computed: processed,
    effects_computed: effectsComputed,
    message: "ATE computation with doubly-robust estimator",
  });
}