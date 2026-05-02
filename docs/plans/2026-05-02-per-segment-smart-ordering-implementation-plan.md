# Per-Segment Smart Ordering Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Serve segment-specific Bayesian link orderings to visitors at request time, using existing infrastructure. Make "AI-powered per-segment personalization" actually work.

**Architecture:** React Server Component (RSC) in `app/[slug]/page.tsx` detects visitor segment (device, country, time-of-day) via request headers, calls `get_smart_ranked_links` RPC to fetch segment-specific ordering, applies it to the links query, and passes the segment key to `PublicPageShell` for the personalized badge.

**Tech Stack:** Next.js 16 App Router, Supabase Postgres RPC, TypeScript, no new dependencies.

---

## Task 1: Add `getSmartRankedLinks` helper to `lib/smart-ordering.ts`

**Files:**
- Modify: `lib/smart-ordering.ts`

**Step 1: Read existing file**

Read `lib/smart-ordering.ts` to confirm current structure. The file has `buildSegmentKey`, `getSmartOrderingStats`, `computeSmartRankings`. Add a new export below them.

**Step 2: Add the helper function**

```typescript
export async function getSmartRankedLinks(
  profileId: string,
  segmentKey: string
): Promise<string[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("get_smart_ranked_links", {
    p_profile_id: profileId,
    p_segment_key: segmentKey,
  });
  if (error || !data) return [];
  return (data as { id: string }[]).map((r) => r.id);
}
```

Note: The `get_smart_ranked_links` RPC already returns `{id}` objects — confirmed from `supabase/migrations/015_smart_ordering.sql`.

**Step 3: Run tests**

Run: `npm test -- --run lib/smart-ordering 2>&1 | tail -5`
Expected: PASS (no regression)

**Step 4: Commit**

```bash
cd C:/Users/asus/Desktop/linkforge && git add lib/smart-ordering.ts && git commit -m "feat(smart-ordering): add getSmartRankedLinks helper"
```

---

## Task 2: Add DB migration for indexes on `smart_link_rankings`

**Files:**
- Create: `supabase/migrations/021_per_segment_serving.sql`

**Step 1: Check existing migrations**

Read `supabase/migrations/015_smart_ordering.sql` to confirm the `smart_link_rankings` table schema and the `get_smart_ranked_links` function signature. Confirm column names and return type.

**Step 2: Write migration**

```sql
-- Index for fast segment-key lookups per profile
CREATE INDEX IF NOT EXISTS idx_smart_link_rankings_profile_segment
  ON smart_link_rankings (profile_id, segment_key);

-- Index for fallback chain lookups (profile_id, sort_position)
CREATE INDEX IF NOT EXISTS idx_smart_link_rankings_profile_position
  ON smart_link_rankings (profile_id, sort_position);

-- Ensure public page (anon role) can call get_smart_ranked_links
-- (may already be granted; idempotent)
GRANT EXECUTE ON FUNCTION get_smart_ranked_links TO anon;
```

**Step 3: Apply migration**

Run: `npx supabase db push --project-id <PROJECT_ID> --no-password 2>&1 | tail -10`
Or if using local supabase: `supabase db push`

**Step 4: Commit**

```bash
git add supabase/migrations/021_per_segment_serving.sql && git commit -m "perf(smart-ordering): add indexes for per-segment ranking queries"
```

---

## Task 3: Rewrite `app/[slug]/page.tsx` for per-segment serving

**Files:**
- Modify: `app/[slug]/page.tsx`

**Step 1: Read current implementation**

Read `app/[slug]/page.tsx` completely. Key: `getProfile` function, links query, social query, manual reordering logic (lines 75-116), props passed to `PublicPageShell`.

**Step 2: Add new imports**

Add `headers` from `next/headers`, `getDeviceType` from `@/lib/analytics`, `buildSegmentKey` and `getSmartRankedLinks` from `@/lib/smart-ordering`.

```typescript
import { headers } from "next/headers";
import { getDeviceType } from "@/lib/analytics";
import { buildSegmentKey, getSmartRankedLinks } from "@/lib/smart-ordering";
```

**Step 3: Add segment detection in the RSC**

After `const { slug } = await params;` and profile fetch, add:

```typescript
// Detect visitor segment
const headersList = await headers();
const userAgent = headersList.get("user-agent") || "";
const country = headersList.get("x-vercel-ip-country") || "*";
const hour = new Date().getHours();
const segmentKey = profile.smart_ordering_enabled
  ? buildSegmentKey(getDeviceType(userAgent), country, hour)
  : null;
```

**Step 4: Fetch segment-specific link ordering in parallel with profile**

Instead of fetching all links and reordering client-side, call RPC to get the ranked link IDs:

```typescript
// Parallel queries
const [linksResult, smartRankingResult] = await Promise.all([
  supabase
    .from("links")
    .select("*")
    .eq("profile_id", profile.id)
    .eq("enabled", true)
    .or(`starts_at.is.null,starts_at.lte.${now}`)
    .or(`expires_at.is.null,expires_at.gte.${now}`),
  segmentKey ? getSmartRankedLinks(profile.id, segmentKey) : Promise.resolve([]),
]);

const { data: links, error: linksError } = linksResult;
const smartLinkIds = smartRankingResult;

if (linksError) {
  logger.error("Failed to fetch links", { slug, error: linksError.message });
}
```

**Step 5: Apply ordering to links**

Replace the client-side reordering block with server-side application:

```typescript
let orderedLinks: typeof links = links || [];

if (smartLinkIds.length > 0) {
  const idOrder = new Map(smartLinkIds.map((id, idx) => [id, idx] as [string, number]));
  const linkItems = (orderedLinks as Array<typeof orderedLinks[0] & { link_type: string }>)
    .filter((l) => l.link_type === "link");
  const headerItems = (orderedLinks as Array<typeof orderedLinks[0] & { link_type: string }>)
    .filter((l) => l.link_type !== "link");

  linkItems.sort((a, b) => {
    const aPos = idOrder.get(a.id) ?? 99999;
    const bPos = idOrder.get(b.id) ?? 99999;
    return aPos - bPos;
  });

  if (headerItems.length === 0) {
    orderedLinks = linkItems;
  } else {
    const originalOrder = [...(orderedLinks as Array<typeof orderedLinks[0] & { sort_order: number }>)].sort(
      (a, b) => a.sort_order - b.sort_order
    );
    const result: typeof orderedLinks = [];
    let linkIdx = 0;
    for (const item of originalOrder) {
      if (item.link_type !== "link") {
        result.push(item);
      } else if (linkIdx < linkItems.length) {
        result.push(linkItems[linkIdx]);
        linkIdx++;
      }
    }
    while (linkIdx < linkItems.length) {
      result.push(linkItems[linkIdx]);
      linkIdx++;
    }
    orderedLinks = result;
  }
}
```

**Step 6: Pass segmentKey to PublicPageShell**

```typescript
<PublicPageShell
  profile={profile}
  links={orderedLinks}
  socialLinks={socialLinks || []}
  slug={slug}
  smartOrderingActive={!!smartLinkIds.length}
  segmentKey={smartLinkIds.length > 0 ? segmentKey : null}
/>
```

**Step 7: Build to verify no TypeScript errors**

Run: `npm run build 2>&1 | grep -E "error|Error|FAIL" | head -10`
Expected: No errors

**Step 8: Run tests**

Run: `npm test -- --run 2>&1 | tail -5`
Expected: All 211 tests pass

**Step 9: Commit**

```bash
git add app/[slug]/page.tsx && git commit -m "feat(smart-ordering): serve per-segment link rankings at request time"
```

---

## Task 4: Update `PublicPageShell.tsx` to show segment badge

**Files:**
- Modify: `components/PublicPageShell.tsx`

**Step 1: Read current component**

Read `components/PublicPageShell.tsx` to find where `smartOrderingActive` is used (likely the "Personalized for you" badge). Note the `smartOrderingActive` prop type.

**Step 2: Add `segmentKey` prop**

Add to interface:
```typescript
segmentKey?: string | null;
```

**Step 3: Update "Personalized for you" badge**

Replace generic badge with segment-aware badge:

```typescript
smartOrderingActive && segmentKey && (
  <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-violet-500/10 to-purple-500/10 border border-violet-500/20">
    <Sparkles className="w-3 h-3 text-violet-400" />
    <span className="text-xs font-medium text-violet-300">
      Personalized for {formatSegmentBadge(segmentKey)}
    </span>
  </div>
)
```

Add helper:

```typescript
function formatSegmentBadge(segmentKey: string): string {
  const parts = segmentKey.split("|");
  const device = parts[0] === "*" ? "" : parts[0];
  const country = parts[1] === "*" ? "" : parts[1];

  const segments: string[] = [];
  if (device) segments.push(capitalize(device));
  if (country) segments.push(country);
  return segments.join(" in ") || "you";
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
```

Note: Capitalize is inline utility (not adding lodash). `Sparkles` icon from lucide-react — check existing imports.

**Step 4: Build**

Run: `npm run build 2>&1 | grep -E "error TS" | head -5`
Expected: No TypeScript errors

**Step 5: Run tests**

Run: `npm test -- --run 2>&1 | tail -5`
Expected: All 211 tests pass

**Step 6: Commit**

```bash
git add components/PublicPageShell.tsx && git commit -m "feat(smart-ordering): show segment-aware personalization badge"
```

---

## Task 5: Add integration test for segment detection and ordering

**Files:**
- Create: `__tests__/smart-ordering/per-segment-serving.test.ts`

**Step 1: Read existing smart ordering tests**

Glob `__tests__/**/smart*` and `__tests__/**/smart-ordering*` to see pattern. Also check test setup/supabase mock approach.

**Step 2: Write integration test**

```typescript
import { describe, it, expect, vi } from "vitest";
import { buildSegmentKey } from "@/lib/smart-ordering";

describe("buildSegmentKey", () => {
  it("returns mobile|US|afternoon for mobile device in US during afternoon", () => {
    const key = buildSegmentKey("mobile", "US", 14);
    expect(key).toBe("mobile|US|afternoon");
  });

  it("returns desktop|*-night for desktop with no country at night", () => {
    const key = buildSegmentKey("desktop", null, 2);
    expect(key).toBe("desktop|*|night");
  });

  it("returns tablet|JP|morning for tablet in Japan during morning hours", () => {
    const key = buildSegmentKey("tablet", "JP", 9);
    expect(key).toBe("tablet|JP|morning");
  });

  it("maps morning boundary correctly (6-11)", () => {
    expect(buildSegmentKey("desktop", "GB", 6)).toBe("desktop|GB|morning");
    expect(buildSegmentKey("desktop", "GB", 11)).toBe("desktop|GB|morning");
    expect(buildSegmentKey("desktop", "GB", 12)).toBe("desktop|GB|afternoon");
  });

  it("maps evening boundary correctly (18-23)", () => {
    expect(buildSegmentKey("mobile", "DE", 18)).toBe("mobile|DE|evening");
    expect(buildSegmentKey("mobile", "DE", 23)).toBe("mobile|DE|evening");
    expect(buildSegmentKey("mobile", "DE", 0)).toBe("mobile|DE|night");
  });
});
```

**Step 3: Run tests**

Run: `npm test -- --run __tests__/smart-ordering/per-segment-serving.test.ts 2>&1`
Expected: 5 tests pass

**Step 4: Commit**

```bash
git add __tests__/smart-ordering/per-segment-serving.test.ts && git commit -m "test(smart-ordering): add per-segment buildSegmentKey tests"
```

---

## Task 6: Handle edge cases — no rankings exist, RPC fails

**Files:**
- Review: `app/[slug]/page.tsx`

**Step 1: Verify fallback behavior in page.tsx**

The current implementation already falls back to manual `sort_order` when `smartLinkIds` is empty. Confirm this is still correct after the rewrite.

Edge cases to verify:
1. Profile with `smart_ordering_enabled=true` but no `smart_link_rankings` entries → `smartLinkIds = []`, falls back to `sort_order` ✅
2. RPC returns null/error → `getSmartRankedLinks` returns `[]`, falls back ✅
3. Links exist but smart order doesn't include all link IDs → unranked links kept at end (sort_order fallback)
4. `segmentKey = null` when smart ordering disabled → skip RPC entirely ✅

**Step 2: Commit any changes**

If changes were needed, commit. If no changes needed, skip.

---

## Task 7: Mark `/api/smart-ordering/links` as deprecated

**Files:**
- Modify: `app/api/smart-ordering/links/route.ts`

**Step 1: Add deprecation comment**

```typescript
// DEPRECATED: This endpoint is no longer used.
// Per-segment ordering is now served directly from app/[slug]/page.tsx
// via get_smart_ranked_links RPC. This endpoint may be removed in a future release.
```

**Step 2: Commit**

```bash
git add app/api/smart-ordering/links/route.ts && git commit -m "chore: mark smart-ordering/links endpoint as deprecated"
```

---

## Execution Order

1. Task 1: Add helper to `lib/smart-ordering.ts`
2. Task 2: Create DB migration (indexes + grants)
3. Task 3: Rewrite `app/[slug]/page.tsx` (main implementation)
4. Task 4: Update `PublicPageShell.tsx` badge
5. Task 5: Add integration tests
6. Task 6: Edge case review (likely no changes needed)
7. Task 7: Deprecate orphaned endpoint

After all tasks: run full build + test suite, update design doc status to "implemented".

---

## Verification Commands

```bash
# Build
npm run build 2>&1 | grep -E "error|Error" | grep -v "middleware" | head -5

# Tests
npm test -- --run 2>&1 | tail -3

# Specific test
npm test -- --run __tests__/smart-ordering/per-segment-serving.test.ts 2>&1
```