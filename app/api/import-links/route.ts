import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { validateLinkUrl } from "@/lib/sanitize";
import { verifyCsrf, validateUrlForSsrf } from "@/lib/security";
import { logger } from "@/lib/logger";

export async function POST(request: NextRequest) {
  try {
    const contentLength = parseInt(request.headers.get("content-length") || "0");
    if (contentLength > 1024) {
      return NextResponse.json({ error: "Payload too large" }, { status: 413 });
    }

    // CSRF protection — verify same-origin
    if (!verifyCsrf(request)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { url } = await request.json();
    if (!url || !url.includes("linktr.ee")) {
      return NextResponse.json({ error: "Please provide a valid Linktree URL" }, { status: 400 });
    }

    // Validate URL before fetching (SSRF protection)
    if (!validateUrlForSsrf(url)) {
      return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
    }

    // Fetch the Linktree page
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; LinkForge/1.0)" },
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      return NextResponse.json({ error: "Could not fetch that Linktree page" }, { status: 400 });
    }

    const html = await res.text();
    const safeHtml = html.slice(0, 500_000);

    // Parse links from the HTML
    // Linktree renders links in anchor tags with data-testid="LinkButton" or similar
    // We'll use regex to extract href and title from link elements
    const links: { title: string; url: string }[] = [];

    // Method 1: Look for JSON-LD or __NEXT_DATA__ script
    const nextDataMatch = safeHtml.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (nextDataMatch) {
      try {
        const data = JSON.parse(nextDataMatch[1]);
        const account = data?.props?.pageProps?.account;
        if (account?.links) {
          for (const link of account.links) {
            if (link.url && validateLinkUrl(link.url) && link.title) {
              links.push({ title: link.title, url: link.url });
            }
          }
        }
      } catch {
        // JSON parse failed, fall through to regex
      }
    }

    // Method 2: Regex fallback — look for link patterns
    if (links.length === 0) {
      // Look for anchors that look like link-in-bio links
      const anchorRegex = /<a[^>]*href="(https?:\/\/[^"]+)"[^>]*>[\s\S]*?<p[^>]*>([^<]+)<\/p>/gi;
      let match;
      while ((match = anchorRegex.exec(safeHtml)) !== null) {
        const linkUrl = match[1];
        const title = match[2].trim();
        // Skip internal Linktree links
        if (!linkUrl.includes("linktr.ee") && !linkUrl.includes("linktree.com") && linkUrl && validateLinkUrl(linkUrl) && title) {
          links.push({ title, url: linkUrl });
        }
      }
    }

    // Method 3: Look for any external links in the page
    if (links.length === 0) {
      const simpleAnchorRegex = /<a[^>]*href="(https?:\/\/(?!linktr\.ee|linktree\.com)[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
      let match;
      while ((match = simpleAnchorRegex.exec(safeHtml)) !== null) {
        const linkUrl = match[1];
        // Extract text content (strip HTML tags)
        const title = match[2].replace(/<[^>]*>/g, "").trim();
        if (linkUrl && validateLinkUrl(linkUrl) && title && title.length > 1 && title.length < 200) {
          links.push({ title, url: linkUrl });
        }
      }
    }

    // Also try to extract the profile name and bio
    let profileName = null;
    let profileBio = null;
    const nameMatch = safeHtml.match(/<h1[^>]*>([^<]+)<\/h1>/) || safeHtml.match(/"name"\s*:\s*"([^"]+)"/);
    if (nameMatch) profileName = nameMatch[1].trim();
    const bioMatch = safeHtml.match(/<h2[^>]*>([^<]+)<\/h2>/) || safeHtml.match(/"description"\s*:\s*"([^"]+)"/);
    if (bioMatch) profileBio = bioMatch[1].trim();

    return NextResponse.json({
      links: links.slice(0, 50), // cap at 50
      profileName,
      profileBio,
      count: links.length,
    });
  } catch (error) {
    logger.error("Import links failed", { error: String(error) });
    return NextResponse.json({ error: "Failed to import" }, { status: 500 });
  }
}
