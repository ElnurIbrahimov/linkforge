import { NextResponse } from "next/server";
import { getAuthProfile } from "@/lib/supabase/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { z } from "zod";
import { revalidatePublicPage } from "@/lib/revalidation";
import { logger } from "@/lib/logger";
import { logIntervention } from "@/lib/causal/interventions";

const zReorder = z.object({
  link_ids: z.array(z.string().uuid()).min(1).max(200),
});

export async function POST(request: Request) {
  const { supabase, profile } = await getAuthProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const result = zReorder.safeParse(body);
  if (!result.success) {
    return NextResponse.json({ error: result.error.issues[0]?.message || "Invalid request" }, { status: 400 });
  }

  const { data: beforeLinks } = await supabase
    .from("links")
    .select("id, sort_order")
    .eq("profile_id", profile.id);

  const adminClient = createAdminClient();
  const { error } = await adminClient.rpc("batch_update_link_order", {
    p_profile_id: profile.id,
    p_link_ids: result.data.link_ids,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (beforeLinks) {
    logIntervention(
      profile.id,
      "link_reorder",
      "link",
      null,
      { links: beforeLinks.map(l => ({ id: l.id, sort_order: l.sort_order })) },
      { links: result.data.link_ids.map((id, idx) => ({ id, sort_order: idx })) }
    ).catch((err) => {
      logger.error("Failed to log intervention", { error: String(err), interventionType: "link_reorder" });
    });
  }

  revalidatePublicPage(profile.slug);

  return NextResponse.json({ ok: true });
}