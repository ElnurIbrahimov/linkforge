import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDeviceType, getBrowser } from "@/lib/analytics";
import { RATE_LIMIT, RATE_WINDOW_MS, EMAIL_RATE_LIMIT, EMAIL_RATE_WINDOW_MS } from "@/lib/constants";
import { validateUrlForSsrf } from "@/lib/security";
import { logger } from "@/lib/logger";
import { zTrackEvent, validateWithSchema } from "@/lib/validations";
import { getProfile } from "@/lib/profile-cache";
import { computeSessionHash } from "@/lib/session-hash";
import { parseDecisionToken } from "@/lib/ranking-decision-token";

const IN_MEMORY_WINDOW_MS = 60_000;
const IN_MEMORY_MAX = 200;

const inMemoryRateMap = new Map<string, number[]>();

function getClientIp(request: NextRequest): string {
  const vercelForwarded = request.headers.get("x-vercel-forwarded-for");
  if (vercelForwarded) {
    return vercelForwarded.split(",")[0]?.trim() || "unknown";
  }

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }

  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();

  return "unknown";
}

function isInMemoryRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = inMemoryRateMap.get(ip) ?? [];
  const valid = timestamps.filter((t) => now - t < IN_MEMORY_WINDOW_MS);
  if (valid.length >= IN_MEMORY_MAX) return true;
  valid.push(now);
  inMemoryRateMap.set(ip, valid);
  return false;
}

async function isRateLimitedPersistent(
  supabase: ReturnType<typeof createAdminClient>,
  rateKey: string,
  limit = RATE_LIMIT,
  windowMs = RATE_WINDOW_MS,
): Promise<boolean> {
  const { data, error } = await supabase.rpc("consume_request_rate_limit", {
    p_key: rateKey,
    p_limit: limit,
    p_window_ms: windowMs,
  });

  if (error || !data || typeof data !== "object") {
    logger.warn("Rate limit check failed — failing closed", { error: error?.message || "missing SQL function" });
    return true;
  }

  return data.allowed === false;
}

export async function GET(request: NextRequest) {
  return POST(request);
}

export async function POST(request: NextRequest) {
  try {
    const userAgent = request.headers.get("user-agent") || "";
    const ip = getClientIp(request);
    const rateKey = ip !== "unknown" ? `ip:${ip}` : `ua:${userAgent.slice(0, 120)}`;
    const supabase = createAdminClient();

    if (isInMemoryRateLimited(ip)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    if (await isRateLimitedPersistent(supabase, rateKey)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const contentLength = parseInt(request.headers.get("content-length") || "0");
    if (contentLength > 4096) {
      return NextResponse.json({ error: "Payload too large" }, { status: 413 });
    }

    const contentType = request.headers.get("content-type") || "";
    let body: Record<string, unknown>;
    try {
      if (contentType.includes("application/json")) {
        body = await request.json();
      } else {
        body = JSON.parse(await request.text());
      }
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const validation = validateWithSchema(zTrackEvent, body);
    if (!validation.success || !validation.data) {
      return NextResponse.json({ error: validation.errors?.[0] || "Invalid request" }, { status: 400 });
    }
    const { event_type, link_id, email, referrer: bodyReferrer } = validation.data;

    const slugParam = request.nextUrl.searchParams.get("u");
    if (!slugParam) {
      return NextResponse.json({ error: "Missing profile slug" }, { status: 400 });
    }

    const profile = await getProfile(slugParam);

    if (!profile) {
      return NextResponse.json({ error: "No profile" }, { status: 404 });
    }

    const decision_token = typeof body.decision_token === "string" ? body.decision_token : null;
    let decisionId: string | null = null;

    if (decision_token && (event_type === "page_view" || event_type === "email_collect")) {
      const tokenPayload = parseDecisionToken(decision_token);
      if (tokenPayload && tokenPayload.profile_id === profile.id) {
        const { data: decision } = await supabase
          .from("ranking_decisions")
          .select("id")
          .eq("decision_key", tokenPayload.decision_key)
          .maybeSingle();
        decisionId = decision?.id ?? null;

        if (!decision && event_type === "email_collect") {
          await supabase.from("ranking_decisions").insert({
            profile_id: tokenPayload.profile_id,
            slug: tokenPayload.slug,
            context_key: tokenPayload.context_key,
            decision_key: tokenPayload.decision_key,
            ordered_link_ids: tokenPayload.link_ids,
            link_positions: tokenPayload.positions,
          });
          const { data: newDecision } = await supabase
            .from("ranking_decisions")
            .select("id")
            .eq("decision_key", tokenPayload.decision_key)
            .maybeSingle();
          decisionId = newDecision?.id ?? null;
        }
      }
    }

    // Validate link_id belongs to this profile (prevents analytics fraud)
    if (event_type === "link_click" && link_id) {
      const { data: link } = await supabase
        .from("links")
        .select("id")
        .eq("id", link_id)
        .eq("profile_id", profile.id)
        .maybeSingle();
      if (!link) {
        return NextResponse.json({ error: "Invalid link for this profile" }, { status: 400 });
      }
    }

    // Handle email collection
    if (event_type === "email_collect") {
      if (!profile.collect_emails) {
        return NextResponse.json({ error: "Email collection is disabled" }, { status: 403 });
      }
      // Honeypot check: if website field is present, it's a bot
      if (body.website) {
        return NextResponse.json({ ok: true }); // silently succeed, don't process
      }

      // IP-based rate limit: max 3 email collects per IP per 5 minutes
      const emailRateKey = `email:${ip}`;
      if (await isRateLimitedPersistent(supabase, emailRateKey, EMAIL_RATE_LIMIT, EMAIL_RATE_WINDOW_MS)) {
        return NextResponse.json({ error: "Too many requests" }, { status: 429 });
      }

      if (!email) {
        return NextResponse.json({ error: "Invalid email" }, { status: 400 });
      }

      // Check for duplicate before inserting
      const { data: existing } = await supabase
        .from("collected_emails")
        .select("id")
        .eq("profile_id", profile.id)
        .eq("email", email)
        .limit(1)
        .maybeSingle();

      if (existing) {
        return NextResponse.json({ ok: true }); // silently succeed, don't store duplicate
      }

      // Generate verification token with 7-day expiry
      const verifyToken = Array.from(crypto.getRandomValues(new Uint8Array(16)))
        .map(b => b.toString(16).padStart(2, "0"))
        .join("");
      const verifyTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      await supabase.from("collected_emails").insert({
        profile_id: profile.id,
        email,
        verify_token: verifyToken,
        verify_token_expires_at: verifyTokenExpiresAt,
        decision_token: decision_token || null,
        decision_id: decisionId,
      });

      // Queue webhook for async delivery (cron processor handles retries)
      if (profile.webhook_url && validateUrlForSsrf(profile.webhook_url)) {
        await supabase.from("webhook_queue").insert({
          profile_id: profile.id,
          event_type: "email_collected",
          payload: JSON.stringify({ email }),
          webhook_url: profile.webhook_url,
          attempts: 0,
        });
      }

      return NextResponse.json({ ok: true });
    }

    // Get geo data from IP
    const rawReferrer = request.headers.get("referer") || bodyReferrer || null;
    let referrer: string | null = null;
    if (rawReferrer) {
      try {
        const url = new URL(rawReferrer);
        if (url.protocol === "http:" || url.protocol === "https:") {
          referrer = rawReferrer.slice(0, 500); // cap length
        }
      } catch {
        // Invalid URL — discard
      }
    }

    // Use Vercel's free geo headers (zero-latency, encrypted, no external API)
    // Falls back to null on non-Vercel deployments
    const country = request.headers.get("x-vercel-ip-country") || null;
    const city = request.headers.get("x-vercel-ip-city") || null;

    // Parse UTM parameters
    const utm_source = request.nextUrl.searchParams.get("utm_source");
    const utm_medium = request.nextUrl.searchParams.get("utm_medium");
    const utm_campaign = request.nextUrl.searchParams.get("utm_campaign");

    // Compute privacy-first session hash (daily unique, non-reversible)
    const sessionHash = await computeSessionHash(ip, userAgent, profile.id);

    // Insert analytics event
    await supabase.from("analytics_events").insert({
      profile_id: profile.id,
      link_id: event_type === "link_click" ? link_id : null,
      event_type,
      referrer,
      country,
      city,
      device_type: getDeviceType(userAgent),
      browser: getBrowser(userAgent),
      session_hash: sessionHash,
      utm_source: utm_source || null,
      utm_medium: utm_medium || null,
      utm_campaign: utm_campaign || null,
      metadata: decisionId ? { decision_id: decisionId } : undefined,
    });

    // Broadcast page_view for real-time visitor count updates
    if (event_type === "page_view") {
      try {
        const adminClient = createAdminClient();
        await adminClient
          .channel(`visitors:${profile.id}`)
          .send({ type: "broadcast", event: "page_view", payload: {} });
      } catch (err) {
        logger.warn("Broadcast failed", { error: String(err) });
      }
    }

    // Queue webhook for async delivery (cron processor handles retries)
    if (event_type === "link_click" && profile.webhook_url && validateUrlForSsrf(profile.webhook_url)) {
      await supabase.from("webhook_queue").insert({
        profile_id: profile.id,
        event_type: "link_click",
        payload: JSON.stringify({ link_id }),
        webhook_url: profile.webhook_url,
        attempts: 0,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    logger.error("Track endpoint failed", { error: String(err) });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
