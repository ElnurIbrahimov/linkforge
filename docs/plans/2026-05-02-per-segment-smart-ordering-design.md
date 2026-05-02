# Per-Segment Smart Ordering — Design

## Status
Approved 2026-05-02. **Implemented** 2026-05-02.

## Problem

The smart ordering feature computes Bayesian per-segment link rankings (48+ segment combinations: device × country × time-of-day) but only ever serves the global `*|*|*` ordering stored in `profile.smart_link_ids`. All visitors see the same order. The infrastructure exists but the serving path is incomplete.

## Goal

Serve segment-specific link orderings to visitors at request time, using existing infrastructure.

## Architecture

### Serving Flow

```
Visitor → GET /[slug]
  → Extract: x-vercel-ip-country, User-Agent, hour
  → buildSegmentKey(device, country, hour) → e.g. "mobile|US|afternoon"
  → Parallel queries:
      1. profiles (slug lookup) — cached 5s
      2. get_smart_ranked_links(profile_id, segmentKey) — cached 5min CDN
  → Fallback chain if segment has no rankings:
      mobile|US|afternoon → mobile|US|* → mobile|*|* → *|*|* → manual sort_order
  → Return ordered links via PublicPageShell
```

### Fallback Logic

`get_smart_ranked_links` RPC already handles fallback. We just ensure the RSC calls it with the detected segment key instead of always using `*|*|*`.

### Caching Strategy

- Segment-keyed cache: `Cache-Control: public, s-maxage=300, stale-while-revalidate=600` (5min content, 10min stale)
- Profile cache: existing 5s in-memory TTL
- No new storage needed — `smart_link_rankings` table already has per-segment data

### No Schema Changes Required

`smart_link_rankings` table and `get_smart_ranked_links` RPC already exist and work correctly.

## Changes

### 1. `app/[slug]/page.tsx` (Server Component)

- Add `headers()` to get `user-agent`, `x-vercel-ip-country`
- Call `getSmartRankedLinks(profileId, segmentKey)` helper
- Merge ranking order with enabled/valid links query
- Fall back to manual `sort_order` if no rankings exist
- Pass `segmentKey` (or null if smart ordering inactive) to `PublicPageShell`

### 2. `components/PublicPageShell.tsx`

- Receive `smartOrderingActive: boolean` and `segmentKey?: string` props
- When active, show segment-aware badge: "Personalized for [device] in [country]"
- No client-side re-sorting — ordering comes pre-applied from server

### 3. `supabase/migrations/021_per_segment_serving.sql` (new)

- Index: `idx_smart_link_rankings_profile_segment` on `(profile_id, segment_key)`
- Index: `idx_links_profile_enabled` on `(profile_id, enabled)` for the links query
- Grant execute on `get_smart_ranked_links` to anon role (public page uses readonly client)

### 4. `lib/smart-ordering.ts`

- Add `getSmartRankedLinks(profileId, segmentKey)` — wraps `supabase.rpc("get_smart_ranked_links", {...})`

### 5. Deprecate `/api/smart-ordering/links`

- This endpoint is orphaned (public page never calls it)
- Mark as deprecated in a comment; no functional change

## Error Handling

- If RPC fails or returns empty, fall back to manual `sort_order`
- If profile lookup fails, show 404
- If links query fails, show empty page (graceful degradation)

## Testing

- Unit test `buildSegmentKey` with known inputs
- Integration test: visit page with mobile UA + known country header → verify ordering matches segment-specific ranking
- Fallback test: new profile with no `smart_link_rankings` entries → verify manual sort_order still works
- Badge test: verify "Personalized" badge appears when active, shows correct device/country

## Out of Scope

- Thompson Sampling (future work)
- A/B testing (future work)
- Changes to `compute_smart_rankings` or ranking computation logic
- Changes to `profile.smart_link_ids` (still used for admin UI / compute-all logic)