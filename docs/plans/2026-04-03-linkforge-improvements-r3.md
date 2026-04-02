# LinkForge Round 3 Improvements Plan

**Date:** 2026-04-03
**Status:** Ready for Implementation

---

## Overview

Third pass over the LinkForge codebase, addressing critical security, feature gaps, performance, and code quality issues identified by the deep audit.

---

## Security Fixes

### S1 — OG Image: Add Cache-Control + Revalidation
**File:** `app/api/og/route.tsx`

Add `export const revalidate = 3600` and `Cache-Control: public, max-age=3600, s-maxage=86400` headers. Use `generateStaticParams` if possible to pre-generate OG images at build time per profile.

---

### S2 — Webhook Process Cron: Add Bearer Auth
**File:** `app/api/webhooks/process/route.ts`

Add `CRON_SECRET` validation identical to `app/api/cron/cleanup/route.ts`:
```ts
const CRON_SECRET = process.env.CRON_SECRET;
if (!CRON_SECRET || request.headers.get("authorization") !== `Bearer ${CRON_SECRET}`)
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
```

---

### S3 — Email Collector: Add Honeypot + Rate Limit
**File:** `app/api/track/route.ts`

Add honeypot field check: require `email_collect` events to include a `website` field (hidden in UI) — if present, reject silently. Add IP-based rate limit: max 3 email collects per IP per 5 minutes.

---

### S4 — SSRF: Validate URL Before Fetch
**File:** `app/api/import-links/route.ts`

Move `validateLinkUrl()` call BEFORE the `fetch()`. Add IPv6 localhost (`::1`, `::ffff:127.0.0.1`, `::ffff:0:0:0:0`) to the blocklist in `lib/security.ts`.

---

### S5 — CSP: Remove `unsafe-inline` or Use Nonce
**File:** `next.config.ts`

Replace `'unsafe-inline'` with `'nonce-{base64}'` approach and add nonce generation to inline scripts. OR remove `dangerouslySetInnerHTML` usage entirely and sanitize via DOMPurify.

---

### S6 — Health Endpoint: Sanitize Error Messages
**File:** `app/api/health/route.ts`

Return only `status: "healthy" | "degraded"` publicly. Move detailed error logging to server logs only.

---

## Feature Gaps

### F1 — Button Style: Render from Profile Setting
**File:** `components/PublicPage.tsx`

Read `profile.button_style` and apply different CSS per style (rounded/pill/square/outline). Currently all links use the same bento card style regardless of setting.

---

### F2 — Admin LinksManager: Show Scheduled Link Status
**File:** `components/admin/LinksManager.tsx`

Add `isActive` computed field per link and show greyed-out state + "Scheduled" badge for inactive links. Currently admin shows all links as active.

---

### F3 — UTM Parameter Tracking
**File:** `app/api/track/route.ts` + new migration

Add `utm_source`, `utm_medium`, `utm_campaign` fields to `analytics_events` table. Parse from URL in track endpoint. Display UTM breakdown in analytics dashboard.

---

### F4 — Collected Emails: Add Verified/Unverified Flag
**File:** `supabase/migrations/` + `components/admin/`

Add `verified` boolean to `collected_emails` table. Add email verification flow: generate token, send verification email, mark verified on click.

---

### F5 — Setup Wizard: Use Actual Migration SQL
**File:** `components/SetupWizard.tsx`

Remove hardcoded partial SQL preview. Fetch and display the actual `public/setup/migration.sql` content.

---

## Performance Fixes

### P1 — Add Composite Index for Link Scheduling
**File:** `supabase/migrations/`

Add composite index:
```sql
CREATE INDEX idx_links_scheduling ON links(profile_id, enabled, sort_order) WHERE enabled = true;
```

---

### P2 — Visitors Count: Use RPC Instead of JS Aggregation
**File:** `app/api/visitors/route.ts`

Replace JS-side deduplication with a Postgres RPC:
```sql
SELECT COUNT(DISTINCT session_hash) FROM analytics_events WHERE profile_id = $1 AND event_type = 'page_view' AND created_at >= $2 AND session_hash IS NOT NULL
```

---

### P3 — Analytics Dashboard: Use Pre-computed RPC
**File:** `components/admin/AnalyticsDashboard.tsx` + `lib/analytics.ts`

Replace client-side JS aggregation with `get_dashboard_metrics` RPC. Remove dead code `aggregateLinkClicks`.

---

### P4 — Font Preloading for Public Page
**File:** `app/page.tsx`

Add `<link rel="preload">` for selected Google Font. Consider migrating to `next/font` for automatic optimization.

---

## Code Quality Fixes

### C1 — Middleware Proxy Dead Code
**File:** `proxy.ts`

Remove redundant `supabaseResponse = NextResponse.next({ request })` assignment.

---

### C2 — Dead Code Removal
**File:** `lib/analytics.ts`

Remove unused `aggregateLinkClicks` function (never used by callers).

---

### C3 — LinktreeImporter React Key
**File:** `components/admin/LinktreeImporter.tsx`

Change `key={link.url}` to `key={i}` to prevent mis-rendering on duplicate URLs.

---

### C4 — Canonical URL + Structured Data
**File:** `app/page.tsx`

Add `<link rel="canonical">` and improve JSON-LD to include `ItemList` schema for links.

---

## Implementation Notes

- All migrations should be numbered sequentially (007, 008, etc.)
- Test with `npm run test` after changes
- Keep changes focused — one logical area per commit
