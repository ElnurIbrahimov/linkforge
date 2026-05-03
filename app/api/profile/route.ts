import { NextResponse } from "next/server";
import { getAuthProfile } from "@/lib/supabase/auth";
import { zProfileUpdate, validateWithSchema } from "@/lib/validations";
import { sanitizeCSS } from "@/lib/sanitize";
import { validateUrlForSsrf } from "@/lib/security";
import { invalidateProfileCache } from "@/lib/profile-cache";
import { revalidatePublicPage } from "@/lib/revalidation";
import { logger } from "@/lib/logger";
import { logIntervention } from "@/lib/causal/interventions";

export async function PATCH(request: Request) {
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

  const validation = validateWithSchema(zProfileUpdate, body);
  if (!validation.success || !validation.data) {
    return NextResponse.json({ error: validation.errors?.[0] || "Invalid request" }, { status: 400 });
  }

  const updates = validation.data;

  // Sanitize custom_css if provided
  if (updates.custom_css) {
    updates.custom_css = sanitizeCSS(updates.custom_css);
  }

  // Sanitize custom_bg: reject values containing url() or expression() which
  // could be used for tracking or injection via CSS background
  if (updates.custom_bg) {
    const bgLower = updates.custom_bg.toLowerCase();
    if (/\burl\s*\(/i.test(bgLower) || /\bexpression\s*\(/i.test(bgLower)) {
      return NextResponse.json({ error: "Custom background cannot contain url() or expression()" }, { status: 400 });
    }
  }

  // Validate webhook URL for SSRF
  if (updates.webhook_url && !validateUrlForSsrf(updates.webhook_url)) {
    return NextResponse.json({ error: "Webhook URL must be a valid HTTPS URL and cannot point to private/internal addresses" }, { status: 400 });
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
  }

  const { data: beforeProfile } = await supabase
    .from("profiles")
    .select("theme, custom_css, custom_accent, custom_bg")
    .eq("id", profile.id)
    .single();

  const { error } = await supabase.from("profiles").update(updates).eq("id", profile.id);

  if (error) {
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }

  if (beforeProfile) {
    const afterProfile = { ...beforeProfile, ...updates };
    const relevantFields: Record<string, unknown> = {};
    for (const key of ["theme", "custom_css", "custom_accent", "custom_bg"]) {
      if (updates[key as keyof typeof updates] !== undefined) {
        relevantFields[key] = afterProfile[key as keyof typeof afterProfile];
      }
    }
    const beforeRelevant: Record<string, unknown> = {};
    const afterRelevant: Record<string, unknown> = {};
    for (const key of Object.keys(relevantFields)) {
      beforeRelevant[key] = beforeProfile[key as keyof typeof beforeProfile];
      afterRelevant[key] = afterProfile[key as keyof typeof afterProfile];
    }
    if (Object.keys(relevantFields).length > 0) {
      const interventionType = relevantFields.theme !== undefined
        ? "profile_theme_change"
        : "profile_css_change";
      logIntervention(
        profile.id,
        interventionType,
        "profile",
        profile.id,
        beforeRelevant,
        afterRelevant
      ).catch((err) => {
        logger.error("Failed to log intervention", { error: String(err), interventionType: "profile_update" });
      });
    }
  }

  invalidateProfileCache();
  revalidatePublicPage(profile.slug);

  return NextResponse.json({ success: true });
}

export async function GET() {
  const { supabase, profile } = await getAuthProfile();
  if (!supabase || !profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", profile.id)
    .single();

  if (error) {
    return NextResponse.json({ error: "Failed to fetch profile" }, { status: 500 });
  }

  return NextResponse.json({ profile: data });
}