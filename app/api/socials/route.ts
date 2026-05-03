import { NextResponse } from "next/server";
import { getAuthProfile } from "@/lib/supabase/auth";
import { z } from "zod";
import { validateWithSchema } from "@/lib/validations";
import type { SocialPlatformId } from "@/lib/types";
import { SOCIAL_PLATFORMS } from "@/lib/types";
import { revalidatePublicPage } from "@/lib/revalidation";
import { logger } from "@/lib/logger";
import { logIntervention } from "@/lib/causal/interventions";

const VALID_PLATFORMS: SocialPlatformId[] = SOCIAL_PLATFORMS.map(p => p.id);
const zSocialCreate = z.object({
  platform: z.string().refine((v): v is SocialPlatformId => VALID_PLATFORMS.includes(v as SocialPlatformId), { message: "Invalid platform" }),
  url: z.string().url("Invalid URL").max(500, "URL must be 500 characters or less"),
});

export async function GET() {
  const { supabase, profile } = await getAuthProfile();
  if (!supabase || !profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: socials, error } = await supabase
    .from("social_links")
    .select("*")
    .eq("profile_id", profile.id)
    .order("sort_order", { ascending: true });

  if (error) {
    return NextResponse.json({ error: "Failed to fetch socials" }, { status: 500 });
  }

  return NextResponse.json({ socials });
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

  const validation = validateWithSchema(zSocialCreate, body);
  if (!validation.success || !validation.data) {
    return NextResponse.json({ error: validation.errors?.[0] || "Invalid request" }, { status: 400 });
  }

  const { platform, url } = validation.data;

  const { data: existing } = await supabase
    .from("social_links")
    .select("sort_order")
    .eq("profile_id", profile.id)
    .order("sort_order", { ascending: false })
    .limit(1);

  const sort_order = (existing?.[0]?.sort_order ?? -1) + 1;

  const { data: social, error } = await supabase
    .from("social_links")
    .insert({
      profile_id: profile.id,
      platform,
      url,
      sort_order,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: "Failed to create social link" }, { status: 500 });
  }

  logIntervention(
    profile.id,
    "social_add",
    "social_link",
    social.id,
    {},
    { id: social.id, platform: social.platform, url: social.url, sort_order: social.sort_order }
  ).catch((err) => {
    logger.error("Failed to log intervention", { error: String(err), interventionType: "social_create" });
  });

  revalidatePublicPage(profile.slug);

  return NextResponse.json({ social }, { status: 201 });
}

export async function DELETE(request: Request) {
  const { supabase, profile } = await getAuthProfile();
  if (!supabase || !profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "Missing ID" }, { status: 400 });
  }

  const { data: deletedSocial, error } = await supabase
    .from("social_links")
    .delete()
    .eq("id", id)
    .eq("profile_id", profile.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: "Failed to delete social link" }, { status: 500 });
  }

  if (deletedSocial) {
    logIntervention(
      profile.id,
      "social_delete",
      "social_link",
      id,
      { id: deletedSocial.id, platform: deletedSocial.platform, url: deletedSocial.url, sort_order: deletedSocial.sort_order },
      {}
    ).catch((err) => {
      logger.error("Failed to log intervention", { error: String(err), interventionType: "social_delete" });
    });
  }

  revalidatePublicPage(profile.slug);

  return NextResponse.json({ ok: true }, { status: 200 });
}
