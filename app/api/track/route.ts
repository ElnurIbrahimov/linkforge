import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDeviceType, getBrowser } from "@/lib/analytics";
import { RATE_LIMIT, RATE_WINDOW_MS, EMAIL_RATE_LIMIT, EMAIL_RATE_WINDOW_MS } from "@/lib/constants";
import { verifyCsrf } from "@/lib/security";
import { logger } from "@/lib/logger";
import type { EventType } from "@/lib/types";

interface TrackRequestBody {
  event_type: string;
  link_id?: string;
  email?: string;
  referrer?: string;
  website?: string; // honeypot field for bot detection
}

async function computeSessionHash(ip: string, ua: string, profileId: string): Promise<string> {
  const today = new Date().toISOString().split("T")[0];
  const data = `${ip}:${ua}:${profileId}:${today}`;
  const encoder = new TextEncoder();
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoder.encode(data));
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
}

// In-memory rate limiter with eviction
// This now acts only as a fallback if the SQL rate limit function is missing.
const rateMap = new Map<string, { count: number; resetAt: number }>();
let lastEviction = Date.now();
const EVICTION_INTERVAL = 300_000; // 5 minutes

function isRateLimited(ip: string): boolean {
  const now = Date.now();

  // Periodic eviction of stale entries
  if (now - lastEviction > EVICTION_INTERVAL) {
    for (const [key, entry] of rateMap) {
      if (now > entry.resetAt) rateMap.delete(key);
    }
    lastEviction = now;
  }

  const entry = rateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count++;
  return entry.count > RATE_LIMIT;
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
    logger.warn("Falling back to in-memory rate limiter", { error: error?.message || "missing SQL function" });
    return isRateLimited(rateKey);
  }

  return data.allowed === false;
}

const VALID_EVENT_TYPES: EventType[] = ["page_view", "link_click", "email_collect"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidWebhookUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    // Block private IPs
    const host = parsed.hostname;
    if (host === "localhost" || host.startsWith("127.") || host.startsWith("10.") || host.startsWith("192.168.") || host.startsWith("169.254.") || host === "::1" || host.endsWith(".internal")) return false;
    return true;
  } catch { return false; }
}

export async function POST(request: NextRequest) {
  try {
    const contentLength = parseInt(request.headers.get("content-length") || "0");
    if (contentLength > 4096) {
      return NextResponse.json({ error: "Payload too large" }, { status: 413 });
    }

    const userAgent = request.headers.get("user-agent") || "";
    const forwarded = request.headers.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || "unknown";
    const rateKey = ip !== "unknown" ? `ip:${ip}` : `ua:${userAgent.slice(0, 120)}`;
    const supabase = createAdminClient();

    if (await isRateLimitedPersistent(supabase, rateKey)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    // CSRF protection — verify same-origin
    if (!verifyCsrf(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body: TrackRequestBody = await request.json();
    const { event_type, link_id, email } = body;

    // Validate event_type
    if (!(VALID_EVENT_TYPES as readonly string[]).includes(event_type)) {
      return NextResponse.json({ error: "Invalid event_type" }, { status: 400 });
    }

    // Validate link_id is UUID if provided
    if (link_id && !UUID_RE.test(link_id)) {
      return NextResponse.json({ error: "Invalid link_id" }, { status: 400 });
    }

    // Get the profile (single-user app)
    const { data: profile } = await supabase
      .from("profiles")
      .select("id, webhook_url, collect_emails")
      .limit(1)
      .single();

    if (!profile) {
      return NextResponse.json({ error: "No profile" }, { status: 404 });
    }

    // Handle email collection
    if (event_type === "email_collect" && profile.collect_emails) {
      // Honeypot check: if website field is present, it's a bot
      if (body.website) {
        return NextResponse.json({ ok: true }); // silently succeed, don't process
      }

      // IP-based rate limit: max 3 email collects per IP per 5 minutes
      const emailRateKey = `email:${ip}`;
      if (await isRateLimitedPersistent(supabase, emailRateKey, EMAIL_RATE_LIMIT, EMAIL_RATE_WINDOW_MS)) {
        return NextResponse.json({ error: "Too many requests" }, { status: 429 });
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!email || !emailRegex.test(email)) {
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

      // Generate verification token
      const verifyToken = Array.from(crypto.getRandomValues(new Uint8Array(16)))
        .map(b => b.toString(16).padStart(2, "0"))
        .join("");

      await supabase.from("collected_emails").insert({
        profile_id: profile.id,
        email,
        verify_token: verifyToken,
      });

      // Fire webhook if configured
      if (profile.webhook_url && isValidWebhookUrl(profile.webhook_url)) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        try {
          await fetch(profile.webhook_url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ event: "email_collected", email }),
            signal: controller.signal,
          });
        } catch (err) {
          await supabase.from("webhook_queue").insert({
            profile_id: profile.id,
            event_type: "email_collected",
            payload: JSON.stringify({ email }),
            webhook_url: profile.webhook_url,
            attempts: 1,
          });
          logger.warn("Webhook failed, queued for retry", { url: profile.webhook_url, error: String(err) });
        } finally {
          clearTimeout(timeout);
        }
      }

      return NextResponse.json({ ok: true });
    }

    // Get geo data from IP
    const rawReferrer = request.headers.get("referer") || body.referrer || null;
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
    });

    // Fire webhook for link clicks
    if (event_type === "link_click" && profile.webhook_url && isValidWebhookUrl(profile.webhook_url)) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        await fetch(profile.webhook_url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event: "link_click", link_id }),
          signal: controller.signal,
        });
      } catch (err) {
        await supabase.from("webhook_queue").insert({
          profile_id: profile.id,
          event_type: "link_click",
          payload: JSON.stringify({ link_id }),
          webhook_url: profile.webhook_url,
          attempts: 1,
        });
        logger.warn("Webhook failed, queued for retry", { url: profile.webhook_url, error: String(err) });
      } finally {
        clearTimeout(timeout);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    logger.error("Track endpoint failed", { error: String(err) });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
