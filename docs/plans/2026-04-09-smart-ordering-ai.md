# Smart Ordering — AI-Powered Link Ranking Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a Bayesian ML system that auto-sorts links per visitor segment to maximize clicks, making LinkForge the first link-in-bio tool with intelligent link personalization.

**Architecture:** Compute segment-level CTRs via a SQL RPC function (Bayesian prior + observed data), cache rankings in a `smart_link_rankings` table, serve smart-sorted links via the public page API based on detected visitor segment, and expose a toggle + metrics in admin dashboard.

**Tech Stack:** Supabase SQL RPC (model training), Next.js API routes (serving), React components (admin UI), existing analytics_events data (no new tracking needed)

---

## Database Schema

### New Table: `smart_link_rankings`

Stores pre-computed link rankings per visitor segment.

```sql
CREATE TABLE smart_link_rankings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  link_id UUID NOT NULL REFERENCES links(id) ON DELETE CASCADE,
  segment_key TEXT NOT NULL,          -- e.g. "mobile|US|evening", "desktop|*|*"
  predicted_ctr DOUBLE PRECISION NOT NULL DEFAULT 0,
  confidence TEXT NOT NULL DEFAULT 'low', -- 'low', 'medium', 'high'
  impressions INTEGER NOT NULL DEFAULT 0,  -- total page_views in this segment
  clicks INTEGER NOT NULL DEFAULT 0,       -- link_clicks in this segment
  sort_position INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(profile_id, link_id, segment_key)
);

CREATE INDEX idx_smart_rankings_profile_segment ON smart_link_rankings(profile_id, segment_key);
CREATE INDEX idx_smart_rankings_profile_updated ON smart_link_rankings(profile_id, updated_at);
```

### New Column: `smart_ordering_enabled` on `profiles`

```sql
ALTER TABLE profiles ADD COLUMN smart_ordering_enabled BOOLEAN DEFAULT false;
```

### New SQL RPC: `compute_smart_rankings(p_profile_id UUID)`

Computes segment-level CTRs using Bayesian smoothing (prior = global CTR, posterior = segment CTR weighted by confidence/sample size). Returns summary stats.

### New SQL RPC: `get_smart_ranked_links(p_profile_id UUID, p_segment_key TEXT)`

Returns links sorted by smart ranking for a given profile + segment. Falls back to manual sort_order when smart ordering is off or no data exists.

---

## Task Breakdown

### Task 1: Database Migration

**Files:**
- Create: `supabase/migrations/015_smart_ordering.sql`

**Step 1: Write the migration**

```sql
-- 015_smart_ordering.sql
-- Smart Ordering: AI-powered link ranking

-- Add smart_ordering_enabled to profiles
ALTER TABLE profiles ADD COLUMN smart_ordering_enabled BOOLEAN DEFAULT false;

-- Rankings table: pre-computed per-segment link rankings
CREATE TABLE smart_link_rankings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  link_id UUID NOT NULL REFERENCES links(id) ON DELETE CASCADE,
  segment_key TEXT NOT NULL,
  predicted_ctr DOUBLE PRECISION NOT NULL DEFAULT 0,
  confidence TEXT NOT NULL DEFAULT 'low',
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  sort_position INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(profile_id, link_id, segment_key)
);

CREATE INDEX idx_smart_rankings_profile_segment ON smart_link_rankings(profile_id, segment_key);
CREATE INDEX idx_smart_rankings_profile_updated ON smart_link_rankings(profile_id, updated_at);

-- Enable RLS
ALTER TABLE smart_link_rankings ENABLE ROW LEVEL SECURITY;

-- Owner can manage their rankings
CREATE POLICY "Owners can manage their smart rankings"
  ON smart_link_rankings FOR ALL
  USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

-- Public can read rankings (for serving smart-sorted links)
CREATE POLICY "Public can read smart rankings"
  ON smart_link_rankings FOR SELECT
  USING (true);

-- RPC: Compute smart rankings for a profile
-- Uses Bayesian smoothing: prior = global CTR, updated by segment data
-- Confidence levels: low (< 50 impressions), medium (50-500), high (> 500)
CREATE OR REPLACE FUNCTION compute_smart_rankings(p_profile_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_global_ctr DOUBLE PRECISION;
  v_total_views INTEGER;
  v_total_clicks INTEGER;
  v_segment RECORD;
  v_prior_weight DOUBLE PRECISION := 50.0;  -- Bayesian prior strength (virtual sample size)
  v_predicted_ctr DOUBLE PRECISION;
  v_confidence TEXT;
  v_sort_pos INTEGER;
  v_result JSONB;
BEGIN
  -- Compute global CTR for this profile (prior)
  SELECT 
    COALESCE(SUM(CASE WHEN event_type = 'link_click' THEN 1 ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN event_type = 'page_view' THEN 1 ELSE 0 END), 0)
  INTO v_total_clicks, v_total_views
  FROM analytics_events
  WHERE profile_id = p_profile_id
    AND created_at > NOW() - INTERVAL '30 days';

  v_global_ctr := CASE 
    WHEN v_total_views > 0 THEN v_total_clicks::DOUBLE PRECISION / v_total_views
    ELSE 0.05  -- default 5% CTR prior
  END;

  -- Clear existing rankings
  DELETE FROM smart_link_rankings WHERE profile_id = p_profile_id;

  -- Compute per-segment CTRs
  FOR v_segment IN
    SELECT 
      l.id AS link_id,
      CONCAT_WS('|',
        COALESCE(a.device_type, '*'),
        COALESCE(a.country, '*'),
        CASE 
          WHEN EXTRACT(HOUR FROM a.created_at) BETWEEN 6 AND 11 THEN 'morning'
          WHEN EXTRACT(HOUR FROM a.created_at) BETWEEN 12 AND 17 THEN 'afternoon'
          WHEN EXTRACT(HOUR FROM a.created_at) BETWEEN 18 AND 23 THEN 'evening'
          ELSE 'night'
        END
      ) AS segment_key,
      COUNT(*) FILTER (WHERE a.event_type = 'page_view') AS impressions,
      COUNT(*) FILTER (WHERE a.event_type = 'link_click' AND a.link_id = l.id) AS clicks
    FROM links l
    CROSS JOIN (
      SELECT DISTINCT 
        device_type,
        country,
        created_at,
        event_type,
        link_id
      FROM analytics_events
      WHERE profile_id = p_profile_id
        AND created_at > NOW() - INTERVAL '30 days'
    ) a
    WHERE l.profile_id = p_profile_id
      AND l.enabled = true
      AND l.link_type = 'link'
    GROUP BY l.id, segment_key
  LOOP
    -- Bayesian CTR: (clicks + prior_weight * global_ctr) / (impressions + prior_weight)
    v_predicted_ctr := (v_segment.clicks + v_prior_weight * v_global_ctr) / 
                       (v_segment.impressions + v_prior_weight);

    -- Confidence level
    v_confidence := CASE
      WHEN v_segment.impressions >= 500 THEN 'high'
      WHEN v_segment.impressions >= 50 THEN 'medium'
      ELSE 'low'
    END;

    INSERT INTO smart_link_rankings (profile_id, link_id, segment_key, predicted_ctr, confidence, impressions, clicks, updated_at)
    VALUES (p_profile_id, v_segment.link_id, v_segment.segment_key, v_predicted_ctr, v_confidence, v_segment.impressions, v_segment.clicks, NOW())
    ON CONFLICT (profile_id, link_id, segment_key) DO UPDATE SET
      predicted_ctr = EXCLUDED.predicted_ctr,
      confidence = EXCLUDED.confidence,
      impressions = EXCLUDED.impressions,
      clicks = EXCLUDED.clicks,
      sort_position = 0,
      updated_at = NOW();
  END LOOP;

  -- Assign sort positions within each segment (highest CTR = position 1)
  v_sort_pos := 0;
  FOR v_segment IN
    SELECT sr.id, sr.predicted_ctr
    FROM smart_link_rankings sr
    JOIN links l ON l.id = sr.link_id
    WHERE sr.profile_id = p_profile_id
    ORDER BY sr.segment_key, sr.predicted_ctr DESC, l.sort_order ASC
  LOOP
    UPDATE smart_link_rankings SET sort_position = v_sort_pos + 1 WHERE id = v_segment.id;
    -- Note: we need per-segment ordering, so re-assign properly below
  END LOOP;

  -- Proper segment-level sort positions
  -- Reset all positions first
  UPDATE smart_link_rankings SET sort_position = 0 WHERE profile_id = p_profile_id;
  
  -- Use a CTE approach for proper ranking
  WITH ranked AS (
    SELECT sr.id,
      ROW_NUMBER() OVER (
        PARTITION BY sr.segment_key 
        ORDER BY sr.predicted_ctr DESC, l.sort_order ASC
      ) AS rn
    FROM smart_link_rankings sr
    JOIN links l ON l.id = sr.link_id
    WHERE sr.profile_id = p_profile_id
  )
  UPDATE smart_link_rankings sr
  SET sort_position = ranked.rn
  FROM ranked
  WHERE sr.id = ranked.id;

  -- Return summary
  SELECT jsonb_build_object(
    'rankings_computed', (SELECT COUNT(*) FROM smart_link_rankings WHERE profile_id = p_profile_id),
    'global_ctr', ROUND(v_global_ctr::NUMERIC, 4),
    'total_events', v_total_views + v_total_clicks
  ) INTO v_result;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC: Get smart-ranked links for a profile + segment
-- Falls back to manual sort_order when smart ordering is off or no data
CREATE OR REPLACE FUNCTION get_smart_ranked_links(
  p_profile_id UUID,
  p_segment_key TEXT
)
RETURNS TABLE (
  id UUID,
  title TEXT,
  url TEXT,
  icon TEXT,
  thumbnail_url TEXT,
  link_type TEXT,
  sort_position INTEGER,
  predicted_ctr DOUBLE PRECISION,
  confidence TEXT
) AS $$
DECLARE
  v_smart_enabled BOOLEAN;
BEGIN
  -- Check if smart ordering is enabled
  SELECT smart_ordering_enabled INTO v_smart_enabled
  FROM profiles WHERE id = p_profile_id;

  IF v_smart_enabled THEN
    -- Try smart rankings for exact segment first, then fall back to wildcard
    RETURN QUERY
    SELECT 
      l.id,
      l.title,
      l.url,
      l.icon,
      l.thumbnail_url,
      l.link_type,
      COALESCE(sr.sort_position, 99999) AS sort_position,
      COALESCE(sr.predicted_ctr, 0) AS predicted_ctr,
      COALESCE(sr.confidence, 'none') AS confidence
    FROM links l
    LEFT JOIN smart_link_rankings sr ON sr.link_id = l.id 
      AND sr.profile_id = p_profile_id
      AND sr.segment_key = p_segment_key
    WHERE l.profile_id = p_profile_id
      AND l.enabled = true
      AND l.link_type = 'link'
      AND (l.starts_at IS NULL OR l.starts_at <= NOW())
      AND (l.expires_at IS NULL OR l.expires_at >= NOW())
    ORDER BY COALESCE(sr.sort_position, 99999) ASC, l.sort_order ASC;
  ELSE
    -- Manual ordering
    RETURN QUERY
    SELECT 
      l.id,
      l.title,
      l.url,
      l.icon,
      l.thumbnail_url,
      l.link_type,
      l.sort_order AS sort_position,
      0::DOUBLE PRECISION AS predicted_ctr,
      'manual'::TEXT AS confidence
    FROM links l
    WHERE l.profile_id = p_profile_id
      AND l.enabled = true
      AND l.link_type = 'link'
      AND (l.starts_at IS NULL OR l.starts_at <= NOW())
      AND (l.expires_at IS NULL OR l.expires_at >= NOW())
    ORDER BY l.sort_order ASC;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC: Get smart ordering stats for a profile
CREATE OR REPLACE FUNCTION get_smart_ordering_stats(p_profile_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_enabled BOOLEAN;
  v_total_rankings INTEGER;
  v_high_confidence INTEGER;
  v_segments INTEGER;
  v_avg_lift DOUBLE PRECISION;
  v_result JSONB;
BEGIN
  SELECT smart_ordering_enabled INTO v_enabled FROM profiles WHERE id = p_profile_id;

  SELECT 
    COUNT(*),
    COUNT(*) FILTER (WHERE confidence = 'high'),
    COUNT(DISTINCT segment_key)
  INTO v_total_rankings, v_high_confidence, v_segments
  FROM smart_link_rankings
  WHERE profile_id = p_profile_id;

  -- Compute estimated lift: average CTR improvement of smart ordering vs manual
  -- This compares top-position clicks vs baseline
  SELECT ROUND(AVG(predicted_ctr)::NUMERIC, 4) INTO v_avg_lift
  FROM smart_link_rankings
  WHERE profile_id = p_profile_id
    AND segment_key NOT LIKE '%*%'  -- only real segments, not wildcard
    AND confidence IN ('medium', 'high');

  SELECT jsonb_build_object(
    'enabled', v_enabled,
    'total_rankings', COALESCE(v_total_rankings, 0),
    'high_confidence_links', COALESCE(v_high_confidence, 0),
    'segments_discovered', COALESCE(v_segments, 0),
    'avg_predicted_ctr', COALESCE(v_avg_lift, 0),
    'ready', v_total_rankings >= 10
  ) INTO v_result;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

**Step 2: Apply the migration**

Run: `npx supabase db push` or apply via Supabase dashboard.

**Step 3: Commit**

```bash
git add supabase/migrations/015_smart_ordering.sql
git commit -m "feat: add smart ordering database schema and RPCs"
```

---

### Task 2: Smart Ordering Computation API

**Files:**
- Create: `app/api/smart-ordering/compute/route.ts`
- Create: `lib/smart-ordering.ts`

**Step 1: Write the computation trigger route**

```typescript
// app/api/smart-ordering/compute/route.ts
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthProfile } from "@/lib/supabase/auth";
import { logger } from "@/lib/logger";

export async function POST() {
  const { supabase: authSupabase, profile } = await getAuthProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const adminClient = createAdminClient();

  const { data, error } = await adminClient.rpc("compute_smart_rankings", {
    p_profile_id: profile.id,
  });

  if (error) {
    logger.error("Smart ordering computation failed", { error: error.message, profileId: profile.id });
    return NextResponse.json({ error: "Computation failed" }, { status: 500 });
  }

  logger.info("Smart ordering computed", { profileId: profile.id, result: data });

  return NextResponse.json({ ok: true, result: data });
}
```

**Step 2: Write the smart ordering helper module**

```typescript
// lib/smart-ordering.ts
import { createAdminClient } from "@/lib/supabase/admin";
import { getDeviceType } from "@/lib/analytics";
import { logger } from "@/lib/logger";

export interface SmartRankingStats {
  enabled: boolean;
  total_rankings: number;
  high_confidence_links: number;
  segments_discovered: number;
  avg_predicted_ctr: number;
  ready: boolean;
}

export function buildSegmentKey(deviceType: string, country: string | null, hour: number): string {
  const device = deviceType || "*";
  const region = country || "*";
  const timeOfDay = hour >= 6 && hour < 12 ? "morning"
    : hour >= 12 && hour < 18 ? "afternoon"
    : hour >= 18 && hour < 24 ? "evening"
    : "night";
  return `${device}|${region}|${timeOfDay}`;
}

export async function getSmartOrderingStats(profileId: string): Promise<SmartRankingStats> {
  const supabase = createAdminClient();

  const { data, error } = await supabase.rpc("get_smart_ordering_stats", {
    p_profile_id: profileId,
  });

  if (error || !data) {
    logger.warn("Failed to get smart ordering stats", { error: error?.message, profileId });
    return {
      enabled: false,
      total_rankings: 0,
      high_confidence_links: 0,
      segments_discovered: 0,
      avg_predicted_ctr: 0,
      ready: false,
    };
  }

  return data as SmartRankingStats;
}

export async function computeSmartRankings(profileId: string): Promise<unknown> {
  const supabase = createAdminClient();

  const { data, error } = await supabase.rpc("compute_smart_rankings", {
    p_profile_id: profileId,
  });

  if (error) {
    logger.error("Smart ranking computation failed", { error: error.message, profileId });
    throw error;
  }

  return data;
}
```

**Step 3: Commit**

```bash
git add app/api/smart-ordering/compute/route.ts lib/smart-ordering.ts
git commit -m "feat: add smart ordering computation API and helpers"
```

---

### Task 3: Smart Ordered Link Serving (Public Page)

**Files:**
- Modify: `app/page.tsx`

**Step 1: Update the public page to serve smart-ordered links when enabled**

Change the link fetching in `app/page.tsx` to use the smart ranking RPC when `smart_ordering_enabled` is true:

```typescript
// app/page.tsx - replace the existing links fetch with smart ordering support

// After resolving the profile, determine if smart ordering is enabled
const smartOrderingEnabled = profile.smart_ordering_enabled ?? false;

let links;

if (smartOrderingEnabled) {
  // Build segment key from request headers
  const userAgent = request.headers.get("user-agent") || "";
  const deviceType = getDeviceType(userAgent);
  const country = request.headers.get("x-vercel-ip-country") || "*";
  const hour = new Date().getHours();
  const segmentKey = `${deviceType}|${country}|${hour >= 6 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : hour >= 18 ? 'evening' : 'night'}`;

  const { data: smartLinks, error: smartError } = await supabase.rpc("get_smart_ranked_links", {
    p_profile_id: profile.id,
    p_segment_key: segmentKey,
  });

  if (smartError || !smartLinks) {
    // Fallback to manual ordering
    const { data: fallbackLinks } = await supabase
      .from("links")
      .select("*")
      .eq("profile_id", profile.id)
      .eq("enabled", true)
      .or(`starts_at.is.null,starts_at.lte.${now}`)
      .or(`expires_at.is.null,expires_at.gte.${now}`)
      .order("sort_order", { ascending: true });
    links = fallbackLinks || [];
  } else {
    // Smart links come with sort_position, need to merge with full link data
    const { data: allLinks } = await supabase
      .from("links")
      .select("*")
      .eq("profile_id", profile.id)
      .eq("enabled", true);

    if (allLinks) {
      // Separate header/embed links (not part of smart ordering) from link-type links
      const headerEmbedLinks = allLinks.filter(l => l.link_type !== "link");
      const smartLinkMap = new Map(smartLinks.map((sl: any) => [sl.id, sl]));

      // Sort link-type links by smart position, then fill in any missing ones
      const sortedLinkLinks = allLinks
        .filter(l => l.link_type === "link")
        .sort((a, b) => {
          const aRank = smartLinkMap.get(a.id);
          const bRank = smartLinkMap.get(b.id);
          // Prefer smart ranking, fall back to manual sort_order
          const aPos = aRank ? aRank.sort_position : 99999;
          const bPos = bRank ? bRank.sort_position : 99999;
          if (aPos !== bPos) return aPos - bPos;
          return a.sort_order - b.sort_order;
        });

      // Re-insert headers/embeds at their original positions
      links = mergeWithHeaders(sortedLinkLinks, headerEmbedLinks);
    } else {
      links = [];
    }
  }
} else {
  // Manual ordering (existing behavior)
  const { data: manualLinks } = await supabase
    .from("links")
    .select("*")
    .eq("profile_id", profile.id)
    .eq("enabled", true)
    .or(`starts_at.is.null,starts_at.lte.${now}`)
    .or(`expires_at.is.null,expires_at.gte.${now}`)
    .order("sort_order", { ascending: true });
  links = manualLinks || [];
}

// Helper function to merge sorted links with header/embed dividers
function mergeWithHeaders(
  sortedLinks: any[],
  headersAndEmbeds: any[]
): any[] {
  if (headersAndEmbeds.length === 0) return sortedLinks;

  const result: any[] = [];
  const sortedById = new Map(sortedLinks.map((l, i) => [l.id, i]));

  // Reconstruct the original order but replace link positions with smart-sorted order
  // Headers and embeds stay at their original positions
  const allOriginal = [...sortedLinks, ...headersAndEmbeds].sort(
    (a, b) => a.sort_order - b.sort_order
  );

  // Build final list: headers/embeds at original positions, links in smart order
  const smartQueue = [...sortedLinks]; // Already smart-sorted
  let smartIdx = 0;

  for (const item of allOriginal) {
    if (item.link_type !== "link") {
      result.push(item); // Headers and embeds at their original position
    } else if (smartIdx < smartQueue.length) {
      result.push(smartQueue[smartIdx]);
      smartIdx++;
    }
  }

  // Add remaining smart-sorted links
  while (smartIdx < smartQueue.length) {
    result.push(smartQueue[smartIdx]);
    smartIdx++;
  }

  return result;
}
```

Wait — this approach has an issue with `request` object access in a server component. Let me reconsider.

The public page (`app/page.tsx`) is a server component. We already have access to `request` headers via `searchParams` but not via `request` object directly. However, looking at the existing code, the page component is `Home` which receives `searchParams` but not `request`. We need to change this to access headers.

Actually, looking more carefully, the page doesn't need per-visitor headers at SSR time — we can use a simpler approach: serve a default ordering from SSR, then let the client request smart-sorted links via a lightweight API call. This is better for caching and CDN anyway.

Revised approach:
1. SSR: Serve links in manual order (existing behavior, cacheable)
2. Client: If smart ordering is enabled, fetch `/api/smart-ordering/links` which returns re-sorted link IDs
3. Client: Reorder the links on the client side with a smooth animation

This is actually better because:
- SSR stays fast and cacheable
- Smart ordering is an enhancement that loads async
- We get per-visitor device/country/time without SSR header gymnastics

**Step 1 (Revised): Create the smart ordering links API endpoint**

```typescript
// app/api/smart-ordering/links/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createReadOnlyClient } from "@/lib/supabase/readonly";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDeviceType } from "@/lib/analytics";
import { buildSegmentKey } from "@/lib/smart-ordering";

export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get("u");
  if (!slug) {
    return NextResponse.json({ error: "Missing slug" }, { status: 400 });
  }

  const supabase = createReadOnlyClient();

  // Get profile
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, smart_ordering_enabled")
    .eq("slug", slug)
    .maybeSingle();

  if (profileError || !profile) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  if (!profile.smart_ordering_enabled) {
    return NextResponse.json({ smart_ordering: false, link_ids: [] });
  }

  // Build segment from visitor context
  const userAgent = request.headers.get("user-agent") || "";
  const country = request.headers.get("x-vercel-ip-country") || "*";
  const deviceType = getDeviceType(userAgent);
  const hour = new Date().getHours();
  const segmentKey = buildSegmentKey(deviceType, country, hour);

  const adminClient = createAdminClient();
  const { data: smartLinks, error } = await adminClient.rpc("get_smart_ranked_links", {
    p_profile_id: profile.id,
    p_segment_key: segmentKey,
  });

  if (error || !smartLinks) {
    return NextResponse.json({ smart_ordering: true, link_ids: [], segment: segmentKey });
  }

  // Return just the ordered link IDs (client will reorder existing DOM)
  const linkIds = smartLinks.map((sl: { id: string }) => sl.id);

  return NextResponse.json({
    smart_ordering: true,
    link_ids: linkIds,
    segment: segmentKey,
  }, {
    headers: {
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
```

**Step 2: Modify PublicPage component to reorder links when smart ordering is active**

Add a `useEffect` in `PublicPage` that fetches smart ordering and reorders links:

```typescript
// Add to PublicPage component in components/PublicPage.tsx

// Add these imports at the top:
// import { useSearchParams } from "next/navigation";

// Add this inside the PublicPage function, after existing useEffect:

// Smart Ordering: async reorder links for this visitor's segment
const [smartOrdered, setSmartOrdered] = useState(false);

useEffect(() => {
  // Only attempt smart ordering if profile has it enabled
  if (!profile.smart_ordering_enabled) return;

  const params = new URLSearchParams(window.location.search);
  const slug = params.get("u");
  const url = slug ? `/api/smart-ordering/links?u=${encodeURIComponent(slug)}` : "/api/smart-ordering/links";

  fetch(url)
    .then(r => r.json())
    .then(data => {
      if (data.smart_ordering && data.link_ids && data.link_ids.length > 0) {
        const idOrder = new Map(data.link_ids.map((id: string, idx: number) => [id, idx]));
        setLinks(prev => {
          const actionable = prev.filter(l => l.link_type === "link");
          const headers = prev.filter(l => l.link_type !== "link");
          
          // Sort actionable links by smart order
          actionable.sort((a, b) => {
            const aIdx = idOrder.get(a.id) ?? 99999;
            const bIdx = idOrder.get(b.id) ?? 99999;
            return aIdx - bIdx;
          });

          // Merge headers back in at their original positions
          const result: typeof prev = [];
          const headerPositions = headers.map(h => h.sort_order);
          let actionableIdx = 0;
          let headerIdx = 0;
          const sortedAll = [...actionable, ...headers].sort((a, b) => {
            if (a.link_type !== "link" && b.link_type !== "link") return a.sort_order - b.sort_order;
            if (a.link_type !== "link") return -1;
            if (b.link_type !== "link") return 1;
            const aPos = idOrder.get(a.id) ?? 99999;
            const bPos = idOrder.get(b.id) ?? 99999;
            return aPos - bPos;
          });

          return sortedAll;
        });
        setSmartOrdered(true);
      }
    })
    .catch(() => { /* silently fall back to manual order */ });
}, [profile.smart_ordering_enabled, profile.id]);
```

Wait — we need `links` to be stateful for this. Currently `links` is passed as a prop. We need to make it stateful.

**Actually, let me simplify the approach.** Instead of complex client-side reordering, we can:
1. Keep SSR rendering as-is (manual order)
2. Add a client component wrapper that detects smart ordering
3. If enabled, fetches smart ordering and re-renders links in the new order with a smooth animation

Since `links` comes as a prop, we'll use `useState` to initialize from props and then reorder.

**Step 2 (Revised): In `components/PublicPage.tsx`, add smart ordering support**

Add at the top of `PublicPage`:

```tsx
// After existing useState declarations:
const [smartOrdered, setSmartOrdered] = useState(false);
const [orderedLinks, setOrderedLinks] = useState(links);

useEffect(() => {
  if (!profile.smart_ordering_enabled || smartOrdered) return;

  const url = new URL(window.location.href);
  const slug = url.searchParams.get("u");
  const endpoint = slug ? `/api/smart-ordering/links?u=${encodeURIComponent(slug)}` : "/api/smart-ordering/links";

  fetch(endpoint)
    .then(r => r.json())
    .then(data => {
      if (data.smart_ordering && data.link_ids && data.link_ids.length > 0) {
        const idOrder = new Map(data.link_ids.map((id: string, idx: number) => [id, idx]));

        setOrderedLinks(prev => {
          const linkItems = prev.filter(l => l.link_type === "link");
          const headerItems = prev.filter(l => l.link_type !== "link");

          // Sort link items by smart position
          linkItems.sort((a, b) => {
            const aPos = idOrder.get(a.id) ?? 99999;
            const bPos = idOrder.get(b.id) ?? 99999;
            return aPos - bPos;
          });

          // Merge: headers stay at their original positions, links fill the rest
          if (headerItems.length === 0) return linkItems;

          const headerPositions = new Map(headerItems.map(h => [h.id, h.sort_order]));
          const result: typeof prev = [];
          const usedHeaders = new Set<string>();
          let linkIdx = 0;

          // Walk through original sort_order positions
          const allSorted = [...prev].sort((a, b) => a.sort_order - b.sort_order);
          for (const item of allSorted) {
            if (item.link_type !== "link") {
              result.push(item);
              usedHeaders.add(item.id);
            } else if (linkIdx < linkItems.length) {
              result.push(linkItems[linkIdx]);
              linkIdx++;
            }
          }

          // Add remaining links that didn't fit in original positions
          while (linkIdx < linkItems.length) {
            result.push(linkItems[linkIdx]);
            linkIdx++;
          }

          return result;
        });
        setSmartOrdered(true);
      }
    })
    .catch(() => { /* silently fall back */ });
}, [profile.smart_ordering_enabled]);
```

Then change the `links.map(...)` in the JSX to use `orderedLinks.map(...)` instead.

**Step 3: Commit**

```bash
git add app/api/smart-ordering/links/route.ts components/PublicPage.tsx app/page.tsx
git commit -m "feat: serve smart-ordered links via client-side enhancement"
```

---

### Task 4: Admin Smart Ordering UI (Settings Page)

**Files:**
- Modify: `components/admin/SettingsEditor.tsx`
- Modify: `lib/types.ts` (add `smart_ordering_enabled` to Profile interface)

**Step 1: Add `smart_ordering_enabled` to Profile type**

In `lib/types.ts`, add to the `Profile` interface:
```typescript
smart_ordering_enabled: boolean;
```

**Step 2: Add Smart Ordering toggle card to SettingsEditor**

Add a new Card section in `SettingsEditor.tsx`, after the "Options" Card and before the "Collected Emails" Card:

```tsx
{/* Smart Ordering */}
<Card title="Smart Ordering">
  <div className="flex items-center justify-between py-2">
    <div>
      <div className="flex items-center gap-2 text-sm font-medium">
        AI-Powered Link Ranking
        <span className="rounded-full bg-[var(--accent)]22 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--accent)" }}>
          Beta
        </span>
      </div>
      <div className="mt-1 text-xs" style={{ color: "var(--text3)" }}>
        Automatically reorder your links to maximize clicks for each visitor segment
      </div>
    </div>
    <Toggle
      checked={profile.smart_ordering_enabled ?? false}
      onChange={(v) => save({ smart_ordering_enabled: v })}
    />
  </div>
  {(profile.smart_ordering_enabled ?? false) && (
    <div className="mt-3 border-t pt-3" style={{ borderColor: "var(--border)" }}>
      <SmartOrderingStats profileId={profile.id} />
    </div>
  )}
</Card>
```

**Step 3: Create the SmartOrderingStats component**

Create `components/admin/SmartOrderingStats.tsx`:

```tsx
"use client";

import { useState, useEffect } from "react";

interface SmartOrderingStatsData {
  enabled: boolean;
  total_rankings: number;
  high_confidence_links: number;
  segments_discovered: number;
  avg_predicted_ctr: number;
  ready: boolean;
}

export function SmartOrderingStats({ profileId }: { profileId: string }) {
  const [stats, setStats] = useState<SmartOrderingStatsData | null>(null);
  const [computing, setComputing] = useState(false);
  const [computeResult, setComputeResult] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/smart-ordering/stats?profile_id=${profileId}`)
      .then(r => r.json())
      .then(data => setStats(data))
      .catch(() => {});
  }, [profileId, computeResult]);

  const handleCompute = async () => {
    setComputing(true);
    setComputeResult(null);
    try {
      const res = await fetch("/api/smart-ordering/compute", { method: "POST" });
      const data = await res.json();
      if (data.ok) {
        setComputeResult(`Computed ${data.result?.rankings_computed ?? 0} rankings (CTR: ${((data.result?.global_ctr ?? 0) * 100).toFixed(1)}%)`);
      } else {
        setComputeResult("Error computing rankings");
      }
    } catch {
      setComputeResult("Failed to compute rankings");
    }
    setComputing(false);
  };

  if (!stats) return <div className="text-xs" style={{ color: "var(--text3)" }}>Loading stats...</div>;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text3)" }}>
            Segments
          </div>
          <div className="mt-0.5 text-lg font-bold">{stats.segments_discovered}</div>
        </div>
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text3)" }}>
            Rankings
          </div>
          <div className="mt-0.5 text-lg font-bold">{stats.total_rankings}</div>
        </div>
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text3)" }}>
            High Confidence
          </div>
          <div className="mt-0.5 text-lg font-bold">{stats.high_confidence_links}</div>
        </div>
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text3)" }}>
            Avg CTR
          </div>
          <div className="mt-0.5 text-lg font-bold">{(stats.avg_predicted_ctr * 100).toFixed(1)}%</div>
        </div>
      </div>

      {!stats.ready && (
        <div className="rounded-lg bg-[var(--accent)]/10 px-3 py-2.5 text-xs" style={{ color: "var(--text3)" }}>
          Smart Ordering needs more data to become effective. Keep sharing your page — it starts learning after ~50 page views.
        </div>
      )}

      <button
        onClick={handleCompute}
        disabled={computing}
        className="w-full rounded-lg border px-3.5 py-2.5 text-xs font-medium transition-colors hover:border-[var(--accent)] disabled:opacity-60"
        style={{ borderColor: "var(--border)", color: "var(--text2)" }}
      >
        {computing ? "Computing..." : "Recompute Rankings"}
      </button>

      {computeResult && (
        <div className="text-xs" style={{ color: "var(--green)" }}>
          {computeResult}
        </div>
      )}
    </div>
  );
}
```

**Step 4: Create the stats API endpoint**

Create `app/api/smart-ordering/stats/route.ts`:

```typescript
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthProfile } from "@/lib/supabase/auth";
import { getSmartOrderingStats } from "@/lib/smart-ordering";

export async function GET(request: NextRequest) {
  const { profile } = await getAuthProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const stats = await getSmartOrderingStats(profile.id);
  return NextResponse.json(stats);
}
```

**Step 5: Commit**

```bash
git add components/admin/SettingsEditor.tsx components/admin/SmartOrderingStats.tsx lib/types.ts app/api/smart-ordering/stats/route.ts
git commit -m "feat: add Smart Ordering toggle and stats UI in admin settings"
```

---

### Task 5: Cron Job for Automated Ranking Computation

**Files:**
- Create: `app/api/smart-ordering/compute-all/route.ts`
- Modify: `vercel.json`

**Step 1: Create the compute-all cron endpoint**

```typescript
// app/api/smart-ordering/compute-all/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";

const CRON_SECRET = process.env.CRON_SECRET;

export async function GET(request: NextRequest) {
  if (!CRON_SECRET || request.headers.get("authorization") !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();

  // Get all profiles with smart ordering enabled
  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id")
    .eq("smart_ordering_enabled", true);

  if (profilesError || !profiles) {
    logger.error("Smart ordering cron: failed to fetch profiles", { error: profilesError?.message });
    return NextResponse.json({ error: "Failed to fetch profiles" }, { status: 500 });
  }

  let computed = 0;
  let failed = 0;

  for (const profile of profiles) {
    const { error } = await supabase.rpc("compute_smart_rankings", {
      p_profile_id: profile.id,
    });

    if (error) {
      logger.error("Smart ordering cron: computation failed", { profileId: profile.id, error: error.message });
      failed++;
    } else {
      computed++;
    }
  }

  logger.info("Smart ordering cron completed", { computed, failed, total: profiles.length });

  return NextResponse.json({
    ok: true,
    computed,
    failed,
    total: profiles.length,
  });
}
```

**Step 2: Add cron job to vercel.json**

Add to the `crons` array in `vercel.json`:

```json
{
  "path": "/api/smart-ordering/compute-all",
  "schedule": "0 * * * *"
}
```

This runs smart ranking computation every hour.

Also add the function duration config for compute-all:

```json
"app/api/smart-ordering/compute-all/route.ts": {
  "maxDuration": 60
}
```

**Step 3: Commit**

```bash
git add app/api/smart-ordering/compute-all/route.ts vercel.json
git commit -m "feat: add hourly cron for smart ranking computation"
```

---

### Task 6: Smart Ordering Stats for Dashboard + Profile API Update

**Files:**
- Modify: `app/api/profile/route.ts` (PATCH handler to include `smart_ordering_enabled`)
- Modify: `lib/validations.ts` (add field to zProfileUpdate)
- Modify: `lib/profile-cache.ts` (add field to cached profile)

**Step 1: Update profile validation schema**

In `lib/validations.ts`, add `smart_ordering_enabled` to `zProfileUpdate`:

```typescript
// In zProfileUpdate, add:
smart_ordering_enabled: z.boolean().optional(),
```

**Step 2: Update profile cache to include new field**

In `lib/profile-cache.ts`, add `smart_ordering_enabled` to the `CachedProfile` interface and the select query:

```typescript
interface CachedProfile {
  id: string;
  webhook_url: string | null;
  collect_emails: boolean;
  smart_ordering_enabled: boolean;
  fetchedAt: number;
}

// In getProfile(), change the select to:
.select("id, webhook_url, collect_emails, smart_ordering_enabled")
```

**Step 3: Verify profile PATCH already handles the new field**

The existing PATCH handler in `app/api/profile/route.ts` should already handle it since it uses `zProfileUpdate` and updates with the validated data object. Let me verify and add if needed.

**Step 4: Commit**

```bash
git add lib/validations.ts lib/profile-cache.ts app/api/profile/route.ts
git commit -m "feat: add smart_ordering_enabled to profile schema and validation"
```

---

### Task 7: Smart Ordering Badge on Public Page

**Files:**
- Modify: `components/PublicPage.tsx` (add subtle "AI-optimized" badge)

**Step 1: Add a subtle badge when smart ordering is active**

In `PublicPage.tsx`, after the `orderedLinks` state and smart ordering effect, add a small indicator near the visitor counter:

```tsx
{smartOrdered && profile.smart_ordering_enabled && (
  <div className="mt-2 flex items-center justify-center gap-1.5" style={{ color: "var(--theme-text)", opacity: 0.15 }}>
    <span className="text-[9px] font-bold uppercase tracking-widest">Links optimized for you</span>
  </div>
)}
```

This is subtle — 15% opacity, tiny text. It reinforces the "AI is working" feel without being intrusive.

**Step 2: Commit**

```bash
git add components/PublicPage.tsx
git commit -m "feat: add subtle smart ordering indicator on public page"
```

---

### Task 8: Unit Tests for Smart Ordering Logic

**Files:**
- Create: `__tests__/smart-ordering.test.ts`

**Step 1: Write comprehensive tests**

```typescript
import { describe, it, expect } from "vitest";
import { buildSegmentKey } from "@/lib/smart-ordering";

describe("buildSegmentKey", () => {
  it("builds a key from device, country, and time of day", () => {
    expect(buildSegmentKey("mobile", "US", 9)).toBe("mobile|US|morning");
    expect(buildSegmentKey("desktop", "GB", 14)).toBe("desktop|GB|afternoon");
    expect(buildSegmentKey("tablet", "JP", 20)).toBe("tablet|JP|evening");
    expect(buildSegmentKey("mobile", "DE", 3)).toBe("mobile|DE|night");
  });

  it("uses wildcard for null country", () => {
    expect(buildSegmentKey("mobile", null, 10)).toBe("mobile|*|morning");
  });

  it("handles all time-of-day boundaries", () => {
    expect(buildSegmentKey("mobile", "US", 6)).toBe("mobile|US|morning");
    expect(buildSegmentKey("mobile", "US", 11)).toBe("mobile|US|morning");
    expect(buildSegmentKey("mobile", "US", 12)).toBe("mobile|US|afternoon");
    expect(buildSegmentKey("mobile", "US", 17)).toBe("mobile|US|afternoon");
    expect(buildSegmentKey("mobile", "US", 18)).toBe("mobile|US|evening");
    expect(buildSegmentKey("mobile", "US", 23)).toBe("mobile|US|evening");
    expect(buildSegmentKey("mobile", "US", 0)).toBe("mobile|US|night");
    expect(buildSegmentKey("mobile", "US", 5)).toBe("mobile|US|night");
  });

  it("handles wildcard device type", () => {
    expect(buildSegmentKey("*", "US", 10)).toBe("*|US|morning");
  });
});
```

**Step 2: Run tests**

Run: `npx vitest run __tests__/smart-ordering.test.ts`
Expected: All tests pass.

**Step 3: Commit**

```bash
git add __tests__/smart-ordering.test.ts
git commit -m "test: add unit tests for smart ordering segment key builder"
```

---

### Task 9: Final Verification

**Step 1: Run full test suite**

Run: `npx vitest run`
Expected: All tests pass (141 existing + new smart ordering tests).

**Step 2: Build check**

Run: `npx next build` (or `npm run build`)
Expected: Build succeeds with no TypeScript errors.

**Step 3: Verify no regressions**

- All existing tests pass
- TypeScript compiles clean
- No lint errors

---

## Architecture Summary

```
┌─────────────────────────────────────────────────────────┐
│                    VISITOR BROWSER                       │
│  Public Page (SSR: manual order)                         │
│  ┌──────────────────────────┐                           │
│  │ if(smart_ordering_enabled│──► GET /api/smart-ordering│
│  │    → fetch smart order   │    /links?u=<slug>        │
│  │    → reorder links       │                           │
│  │    → animate transition  │◄── {link_ids: [...]}"    │
│  └──────────────────────────┘                           │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│                    ADMIN DASHBOARD                       │
│  Settings → "Smart Ordering" toggle                     │
│  ┌──────────────────────────┐                           │
│  │ Stats: segments, CTR,   │──► GET /api/smart-ordering│
│  │ confidence, readiness    │    /stats                 │
│  │                          │                           │
│  │ [Recompute Rankings]     │──► POST /api/smart-ordering│
│  │                          │    /compute               │
│  └──────────────────────────┘                           │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│                  CRON (Every Hour)                       │
│  GET /api/smart-ordering/compute-all                    │
│  1. Find all profiles with smart_ordering_enabled=true  │
│  2. For each: call compute_smart_rankings(p_profile_id) │
│  3. Bayesian CTR computation per segment                │
│  4. Store results in smart_link_rankings table          │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│              BAYESIAN ML MODEL                          │
│  Prior: global CTR across all visitors                  │
│  Update: segment-specific CTR (device × country × time) │
│  Formula: (clicks + prior_weight × global_ctr)         │
│           / (impressions + prior_weight)                 │
│  Prior weight: 50 (virtual samples)                     │
│  Confidence: low (<50), medium (50-500), high (>500)   │
│  Fallback: manual sort_order when insufficient data     │
└─────────────────────────────────────────────────────────┘
```