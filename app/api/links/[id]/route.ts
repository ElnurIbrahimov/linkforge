import { NextResponse } from "next/server";
import { getAuthProfile } from "@/lib/supabase/auth";
import { logger } from "@/lib/logger";
import { logIntervention } from "@/lib/causal/interventions";
import { revalidatePublicPage } from "@/lib/revalidation";
import { zLinkPatch, validateWithSchema } from "@/lib/validations";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { supabase, profile } = await getAuthProfile();
  if (!supabase || !profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const validation = validateWithSchema(zLinkPatch, body);
  if (!validation.success || !validation.data) {
    return NextResponse.json({ error: validation.errors?.[0] || "Invalid request" }, { status: 400 });
  }

  const sanitizedUpdates = validation.data;

  const { data: beforeLink } = await supabase
    .from("links")
    .select("title, url, icon, link_type, enabled, sort_order, starts_at, expires_at")
    .eq("id", id)
    .eq("profile_id", profile.id)
    .single();

  if (!beforeLink) {
    return NextResponse.json({ error: "Link not found" }, { status: 404 });
  }

  const { error } = await supabase
    .from("links")
    .update(sanitizedUpdates)
    .eq("id", id)
    .eq("profile_id", profile.id);

  if (error) {
    return NextResponse.json({ error: "Failed to update link" }, { status: 500 });
  }

  const afterLink = { ...beforeLink, ...sanitizedUpdates };
  const interventionType =
    sanitizedUpdates.title !== undefined ? "link_title_change" : "link_url_change";

  logIntervention(
    profile.id,
    interventionType,
    "link",
    id,
    beforeLink,
    afterLink
  ).catch((err) => {
    logger.error("Failed to log intervention", { error: String(err), interventionType: "link_update" });
  });

  revalidatePublicPage(profile.slug);

  return NextResponse.json({ success: true }, { status: 200 });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { supabase, profile } = await getAuthProfile();
  if (!supabase || !profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const { data: deletedLink, error } = await supabase
    .from("links")
    .delete()
    .eq("id", id)
    .eq("profile_id", profile.id)
    .select("id, title, url, icon, link_type, enabled, sort_order, starts_at, expires_at")
    .single();

  if (error) {
    return NextResponse.json({ error: "Failed to delete link" }, { status: 500 });
  }

  if (deletedLink) {
    logIntervention(
      profile.id,
      "link_delete",
      "link",
      id,
      { id: deletedLink.id, title: deletedLink.title, url: deletedLink.url, icon: deletedLink.icon, link_type: deletedLink.link_type, enabled: deletedLink.enabled, sort_order: deletedLink.sort_order },
      {}
    ).catch((err) => {
      logger.error("Failed to log intervention", { error: String(err), interventionType: "link_delete" });
    });
  }

  revalidatePublicPage(profile.slug);

  return NextResponse.json({ ok: true });
}