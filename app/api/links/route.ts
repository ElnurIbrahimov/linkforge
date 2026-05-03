import { NextResponse } from "next/server";
import { getAuthProfile } from "@/lib/supabase/auth";
import { zLink, validateWithSchema } from "@/lib/validations";
import { revalidatePublicPage } from "@/lib/revalidation";
import { logger } from "@/lib/logger";
import { logIntervention } from "@/lib/causal/interventions";

export async function GET() {
  const { supabase, profile } = await getAuthProfile();
  if (!supabase || !profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: links, error } = await supabase
    .from("links")
    .select("*")
    .eq("profile_id", profile.id)
    .order("sort_order", { ascending: true })
    .limit(200);

  if (error) {
    return NextResponse.json({ error: "Failed to fetch links" }, { status: 500 });
  }

  return NextResponse.json({ links, limit: 200 });
}

export async function POST(request: Request) {
  const { supabase, profile } = await getAuthProfile();
  if (!supabase || !profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const validation = validateWithSchema(zLink, body);
  if (!validation.success || !validation.data) {
    return NextResponse.json({ error: validation.errors?.[0] || "Invalid request" }, { status: 400 });
  }

  const { title, url, icon, link_type, enabled, starts_at, expires_at } = validation.data;

  const { data: link, error } = await supabase
    .from("links")
    .insert({
      profile_id: profile.id,
      title,
      url: link_type === "header" ? "#" : url,
      icon,
      link_type,
      enabled,
      starts_at: starts_at ?? null,
      expires_at: expires_at ?? null,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: "Failed to create link" }, { status: 500 });
  }

  logIntervention(
    profile.id,
    "link_add",
    "link",
    link.id,
    {},
    { id: link.id, title: link.title, url: link.url, icon: link.icon, link_type: link.link_type, enabled: link.enabled, sort_order: link.sort_order }
  ).catch((err) => {
    logger.error("Failed to log intervention", { error: String(err), interventionType: "link_create" });
  });

  revalidatePublicPage(profile.slug);

  return NextResponse.json({ link }, { status: 201 });
}