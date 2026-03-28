import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDeviceType, getBrowser } from "@/lib/analytics";

// In-memory rate limiter with eviction
// Note: On serverless platforms, this resets per cold start.
// For production scale, replace with @upstash/ratelimit + Redis.
const rateMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 60;
const RATE_WINDOW = 60_000;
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
    rateMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW });
    return false;
  }
  entry.count++;
  return entry.count > RATE_LIMIT;
}

const VALID_EVENT_TYPES = ["page_view", "link_click", "email_collect"];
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
    const forwarded = request.headers.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || "unknown";

    if (isRateLimited(ip)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = await request.json();
    const { event_type, link_id, email } = body;

    // Validate event_type
    if (!VALID_EVENT_TYPES.includes(event_type)) {
      return NextResponse.json({ error: "Invalid event_type" }, { status: 400 });
    }

    // Validate link_id is UUID if provided
    if (link_id && !UUID_RE.test(link_id)) {
      return NextResponse.json({ error: "Invalid link_id" }, { status: 400 });
    }

    const supabase = createAdminClient();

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
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!email || !emailRegex.test(email)) {
        return NextResponse.json({ error: "Invalid email" }, { status: 400 });
      }

      await supabase.from("collected_emails").insert({
        profile_id: profile.id,
        email,
      });

      // Fire webhook if configured
      if (profile.webhook_url && isValidWebhookUrl(profile.webhook_url)) {
        fetch(profile.webhook_url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event: "email_collected", email }),
        }).catch(() => {});
      }

      return NextResponse.json({ ok: true });
    }

    // Get geo data from IP
    const userAgent = request.headers.get("user-agent") || "";
    const referrer = request.headers.get("referer") || body.referrer || null;

    let country = null;
    let city = null;

    // Try free IP geolocation (best-effort, with 2s timeout)
    if (ip !== "unknown" && ip !== "127.0.0.1" && ip !== "::1") {
      try {
        const geoRes = await fetch(`http://ip-api.com/json/${ip}?fields=country,city`, {
          signal: AbortSignal.timeout(2000),
        });
        if (geoRes.ok) {
          const geo = await geoRes.json();
          country = geo.country || null;
          city = geo.city || null;
        }
      } catch {
        // Geo lookup failed or timed out — that's fine
      }
    }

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
    });

    // Fire webhook for link clicks
    if (event_type === "link_click" && profile.webhook_url && isValidWebhookUrl(profile.webhook_url)) {
      fetch(profile.webhook_url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "link_click", link_id }),
      }).catch(() => {});
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
