import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseClickToken } from "@/lib/ranking-decision-token";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
): Promise<NextResponse> {
  const { token } = await params;
  const payload = parseClickToken(token);

  if (!payload) {
    return NextResponse.redirect(new URL("/", request.url), 302);
  }

  const supabase = createAdminClient();

  const { data: link } = await supabase
    .from("links")
    .select("id, url, enabled, starts_at, expires_at, profile_id")
    .eq("id", payload.link_id)
    .maybeSingle();

  if (!link || !link.enabled) {
    return NextResponse.redirect(new URL("/", request.url), 302);
  }

  if (link.starts_at && new Date(link.starts_at) > new Date()) {
    return NextResponse.redirect(new URL("/", request.url), 302);
  }
  if (link.expires_at && new Date(link.expires_at) < new Date()) {
    return NextResponse.redirect(new URL("/", request.url), 302);
  }

  let decisionId: string | null = null;
  const { data: decision } = await supabase
    .from("ranking_decisions")
    .select("id")
    .eq("decision_key", payload.decision_key)
    .maybeSingle();
  decisionId = decision?.id ?? null;

  await supabase.from("click_attributions").insert({
    profile_id: payload.profile_id,
    decision_id: decisionId,
    link_id: payload.link_id,
    link_position: payload.position,
    destination_url: link.url,
  });

  const url = new URL(link.url);
  url.searchParams.set("lf_click_id", payload.link_id);
  const redirectUrl = url.toString();

  return NextResponse.redirect(redirectUrl, 302);
}
