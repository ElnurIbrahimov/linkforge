# Database Index Analysis

Analysis of hot query patterns and recommended indexes for LinkForge.

## Query Patterns Summary

| Table | Query Columns | Frequency |
|-------|--------------|-----------|
| `analytics_events` | `profile_id`, `event_type`, `created_at`, `link_id`, `session_hash` | High |
| `ranking_decisions` | `profile_id`, `decision_key`, `created_at` | High |
| `conversion_events` | `profile_id`, `conversion_type`/`event_name`, `created_at`, `click_id`, `decision_id` | High |
| `click_attributions` | `click_id`, `token`/`decision_id`, `link_id` | High |
| `links` | `profile_id`, `enabled`, `starts_at`, `expires_at` | High |
| `collected_emails` | `profile_id`, `email`, `verify_token` | Medium |
| `profiles` | `slug`, `user_id` | Medium |

---

## Detailed Analysis

### `analytics_events`

**Hot Query Patterns:**
```ts
// Dashboard metrics - profile + date range
supabase.from("analytics_events").select("*")
  .eq("profile_id", profileId)
  .gte("created_at", windowStart)

// Time series - profile + event_type + date
supabase.from("analytics_events").select("*")
  .eq("profile_id", profileId)
  .eq("event_type", "page_view")
  .gte("created_at", since)

// Smart ordering computation - link + date
supabase.from("analytics_events").select("*")
  .eq("link_id", linkId)
  .gte("created_at", now() - interval '30 days')
```

**Current Indexes:**
- `idx_analytics_profile_date` on `(profile_id, created_at)`
- `idx_analytics_event_type` on `(event_type)`
- `idx_analytics_link` on `(link_id)`
- `idx_analytics_session_hash` on `(session_hash)` WHERE `session_hash IS NOT NULL`
- `idx_analytics_created_at` on `(created_at)`
- `idx_analytics_profile_type_date` on `(profile_id, event_type, created_at)`
- `idx_analytics_profile_type_link_date` on `(profile_id, event_type, link_id, created_at)`

**Recommended Additional Indexes:**
| Index | Columns | Priority | Rationale |
|-------|---------|----------|-----------|
| `(link_id, event_type, created_at)` | `link_id, event_type, created_at` | Medium | Composite index for smart ordering queries that filter by link + event type + date. Already partially covered by `idx_analytics_profile_type_link_date` but without profile_id prefix. |

---

### `ranking_decisions`

**Hot Query Patterns:**
```ts
// Token lookup - decision_key (unique lookup)
supabase.from("ranking_decisions").select("*")
  .eq("decision_key", token)

// Read decisions for a profile
supabase.from("ranking_decisions").select("*")
  .eq("profile_id", profileId)
  .order("created_at", { ascending: false })
```

**Current Indexes:**
- `idx_ranking_decisions_profile_id` on `(profile_id)`
- `idx_ranking_decisions_decision_key` on `(decision_key)` UNIQUE
- `idx_ranking_decisions_created_at` on `(created_at DESC)`

**Recommended Additional Indexes:**
| Index | Columns | Priority | Rationale |
|-------|---------|----------|-----------|
| `(profile_id, created_at DESC)` | `profile_id, created_at` | Low | Already covered by separate indexes on each column; composite index would help profile + date DESC ordering. |

**Status:** Well indexed. `decision_key` is UNIQUE so lookups are O(1).

---

### `conversion_events`

**Hot Query Patterns:**
```ts
// By profile + date range
supabase.from("conversion_events").select("*")
  .eq("profile_id", profileId)
  .gte("created_at", since)

// Attribution - by click_id
supabase.from("conversion_events").select("*")
  .eq("click_id", clickId)

// Attribution - by decision_id
supabase.from("conversion_events").select("*")
  .eq("decision_id", decisionId)

// Event type filtering
supabase.from("conversion_events").select("*")
  .eq("profile_id", profileId)
  .eq("event_name", "email_verified")
```

**Current Indexes:**
- `idx_conversion_events_profile_id` on `(profile_id)`
- `idx_conversion_events_link_id` on `(link_id, created_at DESC)`
- `idx_conversion_events_click_id` on `(click_id)`
- `idx_conversion_events_decision_id` on `(decision_id)`
- `idx_conversion_events_external_id_profile` on `(profile_id, external_id)` WHERE `external_id IS NOT NULL`

**Recommended Additional Indexes:**
| Index | Columns | Priority | Rationale |
|-------|---------|----------|-----------|
| `(profile_id, event_name, created_at)` | `profile_id, event_name, created_at` | Medium | Supports filtering by profile + event type + date (e.g., all `email_verified` events for a profile). |

---

### `click_attributions`

**Hot Query Patterns:**
```ts
// Attribution lookup by click_id (primary lookup)
supabase.from("click_attributions").select("*")
  .eq("click_id", clickId)

// Attribution lookup by decision_id
supabase.from("click_attributions").select("*")
  .eq("decision_id", decisionId)

// Link attribution analysis
supabase.from("click_attributions").select("*")
  .eq("link_id", linkId)
  .gte("created_at", since)
```

**Current Indexes:**
- `idx_click_attributions_profile_id` on `(profile_id)`
- `idx_click_attributions_link_id` on `(link_id, created_at DESC)`
- `idx_click_attributions_decision_id` on `(decision_id)`

**Recommended Additional Indexes:**
| Index | Columns | Priority | Rationale |
|-------|---------|----------|-----------|
| `(click_id)` | `click_id` | High | Primary lookup pattern in `/api/track` for attributing clicks. No index exists on `click_id` alone, only via `decision_id` composite. |

---

### `links`

**Hot Query Patterns:**
```ts
// Fetch all links for profile
supabase.from("links").select("*")
  .eq("profile_id", profileId)

// Fetch enabled links only (scheduling)
supabase.from("links").select("*")
  .eq("profile_id", profileId)
  .eq("enabled", true)

// Active links (scheduling - starts_at/expires_at)
supabase.from("links").select("*")
  .eq("profile_id", profileId)
  .eq("enabled", true)
  .is("starts_at", null)  // or .lte("starts_at", now())
  .is("expires_at", null)  // or .gte("expires_at", now())
```

**Current Indexes:**
- `idx_links_profile_order` on `(profile_id, sort_order)`
- `idx_links_scheduling` on `(profile_id, enabled, sort_order)` WHERE `enabled = true`

**Recommended Additional Indexes:**
| Index | Columns | Priority | Rationale |
|-------|---------|----------|-----------|
| `(profile_id, enabled)` | `profile_id, enabled` | Medium | Supports fetching just enabled status without sort_order. |
| Partial: `(profile_id, enabled, starts_at, expires_at)` WHERE `enabled = true` | `profile_id, enabled, starts_at, expires_at` | Low | Supports time-based scheduling queries. |

---

### `collected_emails`

**Hot Query Patterns:**
```ts
// Duplicate check before insert
supabase.from("collected_emails").select("id")
  .eq("profile_id", profileId)
  .eq("email", email)

// Email verification lookup
supabase.from("collected_emails").select("*")
  .eq("verify_token", token)

// List collected emails for profile
supabase.from("collected_emails").select("*")
  .eq("profile_id", profileId)
  .order("created_at", { ascending: false })
```

**Current Indexes:**
- `idx_collected_emails_unique` on `(profile_id, email)` — covers duplicate check
- `idx_collected_emails_verify_token` on `(verify_token)` WHERE `verify_token IS NOT NULL` — covers verification lookup
- `idx_collected_emails_verify_token_expires` on `(verify_token_expires_at)` WHERE `verify_token IS NOT NULL`

**Recommended Additional Indexes:**
| Index | Columns | Priority | Rationale |
|-------|---------|----------|-----------|
| `(profile_id, created_at DESC)` | `profile_id, created_at` | Low | Supports listing emails by newest first. |

**Status:** Well indexed. Primary lookups are covered.

---

### `profiles`

**Hot Query Patterns:**
```ts
// Slug lookup (public pages)
supabase.from("profiles").select("*")
  .eq("slug", slug)

// User's own profile
supabase.from("profiles").select("*")
  .eq("user_id", userId)
```

**Current Indexes:**
- `idx_profiles_slug` on `(slug)` UNIQUE
- `idx_profiles_smart_link_ids` GIN index on `(smart_link_ids)` WHERE `smart_link_ids IS NOT NULL`

**Recommended Additional Indexes:**
| Index | Columns | Priority | Rationale |
|-------|---------|----------|-----------|
| `(user_id)` | `user_id` | Low | Covers `user_id` lookup; `user_id` has UNIQUE constraint so it's indexed. |

**Status:** Well indexed.

---

## Priority Summary

### High Priority
| Table | Index | Reason |
|-------|-------|--------|
| `click_attributions` | `(click_id)` | Primary attribution lookup in track endpoint |

### Medium Priority
| Table | Index | Reason |
|-------|-------|--------|
| `analytics_events` | `(link_id, event_type, created_at)` | Smart ordering computation queries |
| `conversion_events` | `(profile_id, event_name, created_at)` | Event type filtering per profile |

### Low Priority / informational
Additional indexes that may help but are not critical:
- `links`: `(profile_id, enabled)` for simple enabled filtering
- `ranking_decisions`: `(profile_id, created_at DESC)` for ordered profile queries
- `collected_emails`: `(profile_id, created_at DESC)` for email listing

---

## Implementation

To apply recommended indexes, create a migration:

```sql
-- High priority
CREATE INDEX IF NOT EXISTS idx_click_attributions_click_id ON click_attributions(click_id);

-- Medium priority
CREATE INDEX IF NOT EXISTS idx_analytics_link_type_date ON analytics_events(link_id, event_type, created_at);
CREATE INDEX IF NOT EXISTS idx_conversion_events_profile_event_date ON conversion_events(profile_id, event_name, created_at);
```

Run `npx supabase db push` or apply via Supabase dashboard.