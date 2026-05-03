import { NextRequest, NextResponse } from "next/server";
import { validateUrlForSsrf } from "@/lib/security";
import { createAdminClient } from "@/lib/supabase/admin";
import { retry, fetchWithTimeout } from "@/lib/fetch-utils";
import { zUnfurlPayload, validateWithSchema } from "@/lib/validations";

export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const validation = validateWithSchema(zUnfurlPayload, body);
    if (!validation.success || !validation.data) {
      return NextResponse.json({ error: validation.errors?.[0] || "Invalid request" }, { status: 400 });
    }
    const { url } = validation.data;

    if (!validateUrlForSsrf(url)) {
      return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
    }

    const supabase = createAdminClient();
    const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const { data: rateLimitData } = await supabase.rpc("consume_request_rate_limit", {
      p_key: `unfurl:${clientIp}`,
      p_limit: 20,
      p_window_ms: 60000,
    });
    if (rateLimitData && !rateLimitData.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
    }

    const res = await retry(
      () => fetchWithTimeout(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; LinkForge/1.0)" }, timeoutMs: 8000 }),
      3,
      500
    );

    if (!res.ok) return NextResponse.json({ error: "Could not fetch" }, { status: 400 });

    const html = await res.text();
    const safeHtml = html.slice(0, 200_000);

    const titleMatch = safeHtml.match(/<title[^>]*>([^<]+)<\/title>/i)
      || safeHtml.match(/<meta[^>]*property="og:title"[^>]*content="([^"]+)"/i);
    const descMatch = safeHtml.match(/<meta[^>]*name="description"[^>]*content="([^"]+)"/i)
      || safeHtml.match(/<meta[^>]*property="og:description"[^>]*content="([^"]+)"/i);
    const imageMatch = safeHtml.match(/<meta[^>]*property="og:image"[^>]*content="([^"]+)"/i);

    return NextResponse.json({
      title: titleMatch ? titleMatch[1].trim() : null,
      description: descMatch ? descMatch[1].trim() : null,
      image: imageMatch ? imageMatch[1].trim() : null,
    });
  } catch {
    return NextResponse.json({ error: "Failed to unfurl" }, { status: 500 });
  }
}