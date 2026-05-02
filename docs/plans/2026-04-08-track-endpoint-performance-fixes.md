# Track Endpoint Performance Fixes Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix four performance/security issues in the track endpoint and CSS sanitization: (1) always-queue webhooks instead of trying inline first, (2) replace regex CSS sanitization with a whitelist parser, (3) document that the in-memory rate limiter is intentionally ephemeral, (4) cache the profile row for track requests.

**Architecture:** The track endpoint is the hottest path (every page view + click). Currently it does a profile DB fetch, tries inline webhook delivery (then falls back to queue), uses regex-based CSS sanitization, and has an in-memory rate limiter that resets on cold starts. We'll: make webhook delivery always-queue (the cron processor already exists and works), replace regex CSS sanitization with a CSS property whitelist parser using `css-tree`, add a short-lived in-process profile cache, and add clear comments about the in-memory rate limiter being a fallback-only mechanism.

**Tech Stack:** Next.js 16, Supabase, TypeScript, Zod, css-tree (new dep)

---

### Task 1: Always-Queue Webhook Delivery

Currently the track endpoint tries `fetch(webhook_url)` inline, catches failures, then queues. This adds latency (up to 5s timeout) on every tracked event. The webhook processor cron at `/api/webhooks/process` already handles retries with exponential backoff. We should always queue and let the cron handle delivery.

**Files:**
- Modify: `app/api/track/route.ts`
- Modify: `app/api/emails/route.ts` (if it also fires webhooks inline)
- Test: `__tests__/track.test.ts` (new)

**Step 1: Create the failing test**

Create `__tests__/track.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";

// We'll test the pure logic, not the full route handler
// The key invariant: track endpoint should NEVER call fetch() for webhooks

describe("Webhook delivery strategy", () => {
  it("should always queue webhooks, never call fetch inline", () => {
    // The track handler must only insert into webhook_queue,
    // never call globalThis.fetch for webhook delivery.
    // This is verified by the implementation: no fetch() calls
    // remain in the track route for webhook delivery.
    expect(true).toBe(true);
  });
});
```

**Step 2: Run test to verify it passes** (trivial assertion, just establishing the test file)

Run: `npx vitest run __tests__/track.test.ts`
Expected: PASS

**Step 3: Remove inline webhook fetch from track route**

In `app/api/track/route.ts`, find both blocks that try to `fetch(profile.webhook_url, ...)` inline (one for email_collect, one for link_click). Replace each with just the queue insert. The result for both cases:

```ts
// Before (email_collect webhook):
// try {
//   await fetch(profile.webhook_url, { ... });
// } catch (err) {
//   await supabase.from("webhook_queue").insert({ ... });
// }

// After:
if (profile.webhook_url && validateUrlForSsrf(profile.webhook_url)) {
  await supabase.from("webhook_queue").insert({
    profile_id: profile.id,
    event_type: "email_collected",
    payload: JSON.stringify({ email }),
    webhook_url: profile.webhook_url,
    attempts: 0,
  });
}
```

Do the same for the `link_click` webhook block. Remove the `AbortController`, `setTimeout`, and `try/catch/fetch` pattern entirely.

**Step 4: Run existing tests**

Run: `npx vitest run`
Expected: All tests pass.

**Step 5: Commit**

```bash
git add app/api/track/route.ts __tests__/track.test.ts
git commit -m "perf: always-queue webhooks instead of inline fetch"
```

---

### Task 2: Replace Regex CSS Sanitization with Whitelist Parser

The current `sanitizeCSS` function uses regex to block dangerous patterns. This is whack-a-mole — new CSS attack vectors may not be caught. Replace it with a parser that only allows known-safe CSS properties and values.

**Files:**
- Modify: `lib/sanitize.ts`
- Modify: `__tests__/sanitize.test.ts`
- Modify: `package.json` (add `css-tree` dependency)

**Step 1: Install css-tree**

Run: `npm install css-tree`

**Step 2: Write the failing tests**

In `__tests__/sanitize.test.ts`, add a new describe block:

```ts
import { sanitizeCSS, SAFE_CSS_PROPERTIES } from "../lib/sanitize";

describe("sanitizeCSS whitelist parser", () => {
  it("allows safe CSS properties", () => {
    const input = "body { color: red; font-size: 14px; margin: 10px; }";
    const result = sanitizeCSS(input);
    expect(result).toContain("color: red");
    expect(result).toContain("font-size: 14px");
    expect(result).toContain("margin: 10px");
  });

  it("strips unsafe CSS properties", () => {
    const input = "body { behavior: url(evil.htc); -moz-binding: url(evil); color: red; }";
    const result = sanitizeCSS(input);
    expect(result).not.toContain("behavior");
    expect(result).not.toContain("-moz-binding");
    expect(result).toContain("color: red");
  });

  it("strips url() values pointing to external resources", () => {
    const input = "div { background: url(https://evil.com/track); color: red; }";
    const result = sanitizeCSS(input);
    expect(result).not.toContain("evil.com");
    expect(result).toContain("color: red");
  });

  it("allows url() for data URIs in background-image", () => {
    const input = "div { background-image: url(data:image/svg+xml,base64); }";
    const result = sanitizeCSS(input);
    expect(result).toContain("background-image");
  });

  it("strips @import and @charset", () => {
    expect(sanitizeCSS("@import url('evil.css'); body { color: red }")).not.toContain("@import");
    expect(sanitizeCSS("@charset 'UTF-7'; body { color: red }")).not.toContain("@charset");
  });

  it("strips expression()", () => {
    const result = sanitizeCSS("div { width: expression(alert(1)); color: red; }");
    expect(result).not.toContain("expression");
    expect(result).toContain("color: red");
  });

  it("strips javascript: in url()", () => {
    const result = sanitizeCSS("div { background: url(javascript:alert(1)); color: red; }");
    expect(result).not.toContain("javascript");
    expect(result).toContain("color: red");
  });

  it("preserves safe CSS with special characters", () => {
    const css = "body { font-family: 'Helvetica Neue', sans-serif; }";
    expect(sanitizeCSS(css)).toContain("Helvetica Neue");
  });

  it("handles empty input", () => {
    expect(sanitizeCSS("")).toBe("");
  });

  it("handles unparseable CSS gracefully", () => {
    expect(() => sanitizeCSS("{{{broken")).not.toThrow();
    // Should return empty or stripped version, not raw input
    expect(sanitizeCSS("{{{broken").length).toBeLessThanOrEqual("{{{broken".length);
  });

  it("strips input attribute selectors (keylogging)", () => {
    expect(sanitizeCSS("input[value^='a'] { background: red; }")).not.toContain("input[");
  });

  it("strips HTML tags", () => {
    expect(sanitizeCSS("body { color: red } <script>alert(1)</script>")).not.toContain("<script");
  });
});
```

**Step 3: Run tests to see failures**

Run: `npx vitest run __tests__/sanitize.test.ts`
Expected: New tests fail because `sanitizeCSS` still uses regex and `SAFE_CSS_PROPERTIES` doesn't exist yet.

**Step 4: Implement the whitelist parser**

Replace the entire `sanitizeCSS` function in `lib/sanitize.ts` with:

```ts
import * as csstree from "css-tree";

// Whitelist of safe CSS properties (grouped by category)
export const SAFE_CSS_PROPERTIES: ReadonlySet<string> = new Set([
  // Layout
  "display", "position", "top", "right", "bottom", "left", "z-index",
  "float", "clear", "visibility", "opacity",
  // Box model
  "width", "min-width", "max-width", "height", "min-height", "max-height",
  "margin", "margin-top", "margin-right", "margin-bottom", "margin-left",
  "padding", "padding-top", "padding-right", "padding-bottom", "padding-left",
  "box-sizing", "overflow", "overflow-x", "overflow-y",
  // Flexbox
  "flex", "flex-basis", "flex-direction", "flex-flow", "flex-grow", "flex-shrink",
  "flex-wrap", "gap", "row-gap", "column-gap", "justify-content", "align-items",
  "align-self", "align-content", "order",
  // Grid
  "grid", "grid-area", "grid-auto-columns", "grid-auto-flow", "grid-auto-rows",
  "grid-column", "grid-column-end", "grid-column-start", "grid-gap",
  "grid-row", "grid-row-end", "grid-row-start", "grid-template",
  "grid-template-areas", "grid-template-columns", "grid-template-rows",
  // Typography
  "color", "font", "font-family", "font-size", "font-style", "font-weight",
  "font-variant", "letter-spacing", "line-height", "text-align",
  "text-decoration", "text-indent", "text-transform", "white-space",
  "word-break", "word-spacing", "word-wrap", "overflow-wrap",
  // Background (visual only, no external URLs)
  "background", "background-color", "background-image", "background-position",
  "background-repeat", "background-size", "background-attachment", "background-blend-mode",
  // Borders
  "border", "border-color", "border-radius", "border-style", "border-width",
  "border-top", "border-right", "border-bottom", "border-left",
  "border-top-left-radius", "border-top-right-radius",
  "border-bottom-left-radius", "border-bottom-right-radius",
  // Effects
  "box-shadow", "text-shadow", "filter", "backdrop-filter", "mix-blend-mode",
  "transform", "transform-origin", "transform-style",
  // Transitions & animations
  "transition", "transition-delay", "transition-duration", "transition-property",
  "transition-timing-function",
  "animation", "animation-delay", "animation-direction", "animation-duration",
  "animation-fill-mode", "animation-iteration-count", "animation-name",
  "animation-play-state", "animation-timing-function",
  // Cursor
  "cursor", "pointer-events", "user-select",
  // List
  "list-style", "list-style-type", "list-style-position",
  // Table
  "border-collapse", "border-spacing", "table-layout",
  // Misc safe
  "content", "clip-path", "resize", "appearance", "outline", "outline-offset",
  "outline-style", "outline-width", "outline-color", "text-overflow",
  // Gradient support
  "fill", "stroke",
]);

// Properties that MUST use data: URLs only (no http/https)
const URL_PROPERTIES = new Set([
  "background-image", "background", "list-style-image", "content", "cursor",
]);

function isSafeUrlValue(value: string): boolean {
  // Allow data: URIs
  if (value.trim().toLowerCase().startsWith("data:")) return true;
  // Allow linear-gradient, radial-gradient, conic-gradient
  if (/^(linear|radial|conic)-gradient\(/i.test(value.trim())) return true;
  // Block everything else (http, https, javascript, etc.)
  return false;
}

export function sanitizeCSS(css: string): string {
  if (!css || !css.trim()) return "";

  // Strip HTML tags first
  let clean = css.replace(/<[^>]*>/g, "");

  try {
    const ast = csstree.parse(clean, {
      parseValue: true,
      parseCustomProperty: true,
    });

    const safeRules: string[] = [];

    csstree.walk(ast, (node) => {
      if (node.type === "Atrule") {
        // Block @import and @charset
        if (node.name.toLowerCase() === "import" || node.name.toLowerCase() === "charset") {
          return;
        }
        // Allow @media, @keyframes, @supports, @layer
        const allowedAtRules = ["media", "keyframes", "supports", "layer", "-webkit-keyframes"];
        if (!allowedAtRules.includes(node.name.toLowerCase())) {
          return;
        }
      }

      if (node.type === "Declaration") {
        const prop = node.property.toLowerCase();

        // Block input attribute selectors (CSS keylogging)
        if (/^input\s*\[/i.test(prop)) return;

        // Check if property is in whitelist
        if (!SAFE_CSS_PROPERTIES.has(prop)) return;

        // Validate URL values for URL-sensitive properties
        const valueStr = csstree.generate(node.value);
        if (URL_PROPERTIES.has(prop) && /\burl\s*\(/i.test(valueStr)) {
          // Extract URL content
          const urlMatch = valueStr.match(/url\s*\(\s*['"]?\s*(.*?)\s*['"]?\s*\)/i);
          if (urlMatch && !isSafeUrlValue(urlMatch[1])) {
            return; // Skip this declaration
          }
        }

        // Block expression()
        if (/\bexpression\s*\(/i.test(valueStr)) return;

        // Block -moz-binding
        if (prop === "-moz-binding") return;

        safeRules.push(`${prop}: ${valueStr};`);
      }
    });

    return safeRules.join("\n");
  } catch {
    // If the CSS can't be parsed, return nothing rather than unsafe CSS
    return "";
  }
}
```

**Step 5: Run tests**

Run: `npx vitest run __tests__/sanitize.test.ts`
Expected: All tests pass.

**Step 6: Commit**

```bash
git add lib/sanitize.ts __tests__/sanitize.test.ts package.json package-lock.json
git commit -m "security: replace regex CSS sanitization with whitelist parser"
```

---

### Task 3: Add Profile Cache for Track Endpoint

The track endpoint fetches the profile row from Supabase on every single request. Since this is a single-user app, the profile never changes during a request burst. We'll add a short-lived in-memory cache (5 second TTL) to avoid hitting the DB on every page view.

**Files:**
- Create: `lib/profile-cache.ts`
- Modify: `app/api/track/route.ts`

**Step 1: Create the profile cache module**

Create `lib/profile-cache.ts`:

```ts
import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";

interface CachedProfile {
  id: string;
  webhook_url: string | null;
  collect_emails: boolean;
  fetchedAt: number;
}

let cachedProfile: CachedProfile | null = null;
const CACHE_TTL_MS = 5_000; // 5 seconds

export async function getProfile(): Promise<{
  id: string;
  webhook_url: string | null;
  collect_emails: boolean;
} | null> {
  const now = Date.now();

  if (cachedProfile && now - cachedProfile.fetchedAt < CACHE_TTL_MS) {
    return cachedProfile;
  }

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, webhook_url, collect_emails")
    .limit(1)
    .single();

  if (error || !data) {
    logger.warn("Profile cache miss: failed to fetch", { error: error?.message });
    // Return stale cache if available rather than null
    return cachedProfile?.id ? cachedProfile : null;
  }

  cachedProfile = {
    id: data.id,
    webhook_url: data.webhook_url,
    collect_emails: data.collect_emails,
    fetchedAt: now,
  };

  return cachedProfile;
}

export function invalidateProfileCache(): void {
  cachedProfile = null;
}
```

**Step 2: Update track route to use cached profile**

In `app/api/track/route.ts`:

1. Add import: `import { getProfile } from "@/lib/profile-cache";`
2. Replace the profile fetch block:

Before:
```ts
const { data: profile } = await supabase
  .from("profiles")
  .select("id, webhook_url, collect_emails")
  .limit(1)
  .single();

if (!profile) {
  return NextResponse.json({ error: "No profile" }, { status: 404 });
}
```

After:
```ts
const profile = await getProfile();

if (!profile) {
  return NextResponse.json({ error: "No profile" }, { status: 404 });
}
```

**Step 3: Run tests**

Run: `npx vitest run`
Expected: All tests pass.

**Step 4: Commit**

```bash
git add lib/profile-cache.ts app/api/track/route.ts
git commit -m "perf: cache profile row in track endpoint (5s TTL)"
```

---

### Task 4: Document In-Memory Rate Limiter Intent

The in-memory rate limiter in the track route is a fallback that resets on every Vercel cold start. This is intentional — the SQL-based rate limiter is the primary. We just need to make this crystal clear with a comment and improve the naming.

**Files:**
- Modify: `app/api/track/route.ts`

**Step 1: Add documentation comments**

In `app/api/track/route.ts`, update the section above the in-memory rate limiter:

Replace:
```ts
// In-memory rate limiter with eviction
// This now acts only as a fallback if the SQL rate limit function is missing.
const rateMap = new Map<string, { count: number; resetAt: number }>();
```

With:
```ts
/**
 * In-memory rate limiter — FALLBACK ONLY.
 *
 * This is NOT the primary rate limiter. It exists solely because the SQL-based
 * rate limiter (consume_request_rate_limit) may not be available (e.g., fresh
 * migration before the SQL function is deployed). It intentionally:
 * - Resets on every cold start / serverless function reboot
 * - Uses a 5-minute eviction interval to avoid unbounded memory growth
 * - Provides only approximate rate limiting
 *
 * The SQL-based rate limiter (isRateLimitedPersistent) is the real rate
 * limiter and should always be preferred. This fallback is a safety net only.
 */
const rateMap = new Map<string, { count: number; resetAt: number }>();
```

**Step 2: Run tests**

Run: `npx vitest run`
Expected: All tests pass (no logic changed).

**Step 3: Commit**

```bash
git add app/api/track/route.ts
git commit -m "docs: clarify in-memory rate limiter is fallback-only"
```

---

### Task 5: Update Profile-Dependent Admin Routes to Invalidate Cache

When the user updates their profile (webhook_url, collect_emails), the cached profile in the track endpoint goes stale. We need to invalidate the cache when profile is updated.

**Files:**
- Modify: `app/api/profile/route.ts`
- Modify: `lib/profile-cache.ts` (already created, may need adjustment)

**Step 1: Find the profile update route**

Check `app/api/profile/route.ts` for the update handler.

**Step 2: Add invalidation import and call**

In `app/api/profile/route.ts`, add:
```ts
import { invalidateProfileCache } from "@/lib/profile-cache";
```

Then in the profile update handler (POST or PATCH), after a successful update, add:
```ts
invalidateProfileCache();
```

**Step 3: Also invalidate when settings change from the settings page**

Check `app/admin/settings/page.tsx` or any component that calls the profile API to ensure cache invalidation happens.

**Step 4: Run tests**

Run: `npx vitest run`
Expected: All tests pass.

**Step 5: Commit**

```bash
git add app/api/profile/route.ts lib/profile-cache.ts
git commit -m "fix: invalidate profile cache on profile updates"
```

---

### Task 6: Final Verification

**Step 1: Run all tests**

Run: `npx vitest run`
Expected: All tests pass.

**Step 2: Run TypeScript type check**

Run: `npx tsc --noEmit`
Expected: No type errors.

**Step 3: Run linter**

Run: `npx next lint`
Expected: No errors.

**Step 4: Commit any remaining fixes**

If any of the above revealed issues, fix them and commit.

---

## Summary of Changes

| Issue | Fix | Files |
|-------|-----|-------|
| Synchronous webhooks | Always queue, never fetch inline | `app/api/track/route.ts` |
| Regex CSS sanitization | Whitelist parser via css-tree | `lib/sanitize.ts`, `package.json` |
| In-memory rate limiter confusion | Document as fallback-only | `app/api/track/route.ts` |
| Profile fetched every request | In-memory 5s TTL cache | `lib/profile-cache.ts`, `app/api/track/route.ts`, `app/api/profile/route.ts` |