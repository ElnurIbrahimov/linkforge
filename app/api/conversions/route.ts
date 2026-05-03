import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createHash, timingSafeEqual } from "crypto";
import { logger } from "@/lib/logger";
import { zConversionEvent, validateWithSchema } from "@/lib/validations";

export async function POST(request: NextRequest) {
  try {
    const supabase = createAdminClient();
    const contentLength = parseInt(request.headers.get("content-length") || "0");
    if (contentLength > 4096) {
      return NextResponse.json({ error: "Payload too large" }, { status: 413 });
    }

    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const secretHeader = request.headers.get("x-linkforge-conversion-secret");

    if (!secretHeader) {
      return NextResponse.json({ error: "Missing conversion secret" }, { status: 401 });
    }

    const validation = validateWithSchema(zConversionEvent, body);
    if (!validation.success || !validation.data) {
      return NextResponse.json({ error: validation.errors?.[0] || "Invalid request" }, { status: 400 });
    }
    const { lf_click_id, event_name, value, currency, external_id, metadata } = validation.data;

    if (!lf_click_id) {
      return NextResponse.json({ error: "lf_click_id is required" }, { status: 400 });
    }

    const { data: click } = await supabase
      .from("click_attributions")
      .select("id, profile_id, decision_id, link_id")
      .eq("id", lf_click_id)
      .limit(1)
      .maybeSingle();

    if (!click) {
      return NextResponse.json({ error: "Click not found or attribution expired" }, { status: 404 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, inbound_conversion_secret_hash")
      .eq("id", click.profile_id)
      .maybeSingle();

    if (!profile || !profile.inbound_conversion_secret_hash) {
      return NextResponse.json({ error: "Conversion tracking not configured" }, { status: 403 });
    }

    const providedHash = createHash("sha256").update(secretHeader).digest("hex");
    const expectedHash = profile.inbound_conversion_secret_hash;
    if (providedHash.length !== expectedHash.length || !timingSafeEqual(Buffer.from(providedHash), Buffer.from(expectedHash))) {
      return NextResponse.json({ error: "Invalid conversion secret" }, { status: 403 });
    }

    if (external_id) {
      const { data: existing } = await supabase
        .from("conversion_events")
        .select("id")
        .eq("profile_id", click.profile_id)
        .eq("external_id", external_id)
        .limit(1)
        .maybeSingle();
      if (existing) {
        return NextResponse.json({ ok: true, deduplicated: true });
      }
    }

    await supabase.from("conversion_events").insert({
      profile_id: click.profile_id,
      click_id: click.id,
      decision_id: click.decision_id,
      link_id: click.link_id,
      event_name,
      value: value ?? 0,
      currency: currency ?? "USD",
      external_id: external_id || null,
      source: "external",
      metadata: metadata || null,
    });

    logger.info("External conversion recorded", {
      click_id: click.id,
      profile_id: click.profile_id,
      event_name,
      value,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    logger.error("Conversion ingestion failed", { error: String(err) });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json(
    { error: "Method not allowed" },
    { status: 405 }
  );
}
