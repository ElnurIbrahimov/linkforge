import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDeviceType, getBrowser } from "@/lib/analytics";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { event_type, link_id, email } = body;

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
    if (event_type === "email_collect" && email && profile.collect_emails) {
      await supabase.from("collected_emails").insert({
        profile_id: profile.id,
        email,
      });

      // Fire webhook if configured
      if (profile.webhook_url) {
        fetch(profile.webhook_url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event: "email_collected", email }),
        }).catch(() => {});
      }

      return NextResponse.json({ ok: true });
    }

    // Get geo data from IP
    const forwarded = request.headers.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || "unknown";
    const userAgent = request.headers.get("user-agent") || "";
    const referrer = request.headers.get("referer") || body.referrer || null;

    let country = null;
    let city = null;

    // Try free IP geolocation (best-effort)
    if (ip !== "unknown" && ip !== "127.0.0.1" && ip !== "::1") {
      try {
        const geoRes = await fetch(`http://ip-api.com/json/${ip}?fields=country,city`);
        if (geoRes.ok) {
          const geo = await geoRes.json();
          country = geo.country || null;
          city = geo.city || null;
        }
      } catch {
        // Geo lookup failed — that's fine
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
    if (event_type === "link_click" && profile.webhook_url) {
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
