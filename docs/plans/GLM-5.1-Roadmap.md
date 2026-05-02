# GLM 5.1 Roadmap for LinkForge

> Created: 2026-04-09
> Status: Planning
> Owner: Elnur / GLM 5.1

---

## Executive Summary

LinkForge has evolved through 3 sessions of engineering work. Sessions 1-2 built performance fixes and Smart Ordering (Bayesian ML for link ordering). Session 3 performed a full engineering review — fixing 14 security/reliability/correctness issues, adding 16 tests, and consolidating technical debt.

**The next frontier is CauseLink: a Causal Analytics Engine.** No link-in-bio tool on the market understands causation. They all show correlations disguised as insights. CauseLink changes that by answering the question creators actually care about: **"What SHOULD I change?"** — backed by causal inference, not guesswork.

---

## What We've Built So Far

### Session 1: Performance & Security Fixes
1. Always-queue webhooks (removed inline fetch from track route)
2. Replace regex CSS sanitization with css-tree whitelist parser
3. Add profile cache (5s TTL in-memory)
4. Document rate limiter as fallback-only
5. Cache invalidation on profile update

### Session 2: Smart Ordering (Bayesian ML)
All 9 tasks completed:
1. Database Migration (`015_smart_ordering.sql`)
2. Computation API (`/api/smart-ordering/compute`)
3. Smart Ordered Link Serving (`/api/smart-ordering/links`)
4. Admin UI (Smart Ordering toggle + stats in SettingsEditor)
5. Stats API (`/api/smart-ordering/stats`)
6. Cron Job (`/api/smart-ordering/compute-all`)
7. Profile/Validation/Cache Updates
8. Unit Tests (8 for `buildSegmentKey()`)
9. Final Verification (150 tests pass, 0 TypeScript errors)

### Session 3: Full Engineering Review
**Correctness & Security Fixes:**
1. SettingsEditor bypasses API validation → routed through PATCH /api/profile
2. `/api/links` POST uses manual validation → replaced with `validateWithSchema(zLink, body)`
3. `/api/socials` POST lacks validation → added `zSocialCreate` schema
4. `/api/emails/export` lacks CSV injection protection → added `csvSafe()`
5. Smart ordering slug not sanitized → truncated + stripped non-slug chars
6. Profile cache serves stale data indefinitely → capped at 60s stale window
7. `/api/visitors`, `/api/og`, `/api/health` use admin client → switched to `createReadOnlyClient()`
8. Webhook processor logs URLs → removed URL from log output
9. `/api/og` uses `.single()` which 500s on empty → changed to `.maybeSingle()`
10. `zLink` rejects `#` URLs for header links → added `.refine()` accepting `#` or valid URLs

**Cleanup & Consolidation:**
11. `csvSafe()` duplicated across 3 route files → extracted to shared `lib/constants.ts`
12. Unused `start`/`latency` variables in health endpoint → removed

**Tests Added:**
13. `__tests__/csv-export.test.ts` — 6 tests for `csvSafe()`
14. `__tests__/validation-schemas.test.ts` — 10 tests for `zLink` and social validation

**Final state: 166 tests pass, 0 TypeScript errors**

---

## The State-of-the-Art Feature: CauseLink (Causal Analytics Engine)

### The Problem

Every analytics tool in existence shows correlations disguised as insights:

- "Your clicks went up 15%" — but was it the button color, a viral tweet, or just a different day?
- "Mobile users click more" — or does your audience just happen to be mobile users?
- "Position 1 gets 40% more clicks" — or do popular links get moved to position 1? (reverse causality)

**Correlation ≠ Causation.** Nobody in this market solves this. CauseLink does.

### What CauseLink Does

| What All Tools Do (Correlation) | What CauseLink Does (Causation) |
|---|---|
| "Clicks went up 15%" | "The title change CAUSED a 12% increase (95% CI), controlling for traffic source and day of week" |
| "Mobile users click more" | "Mobile users appear to click more, but this is 87% explained by traffic source — not a real effect" |
| "Position 1 gets 40% more clicks" | "Position 1 gets 40% more clicks, but reverse causality detected — popular links were moved TO position 1" |
| "CTR dropped yesterday" | "CTR drop causally attributed to: traffic source shift from Twitter → Direct (85% confidence)" |

### Architecture

```
visitor_events (existing) → Feature Engineering → Causal Model
interventions (NEW)      ↗                    ↓
                                              ↓
                                    Causal Insights API
                                              ↓
                                    Admin Dashboard
```

### The 4 Layers

#### Layer 1: Intervention Tracking
**Data Foundation** — Log every change as a structured treatment event.

Currently, when a user changes a link title, reorders links, or updates a theme, there's no structured record of WHEN and WHAT changed. This is the key enabler — without it, you can't do any causal analysis.

Schema:
- `interventions` table: id, profile_id, type (link_reorder, title_change, theme_change, etc.), before_snapshot, after_snapshot, created_at
- Captures every meaningful change as a "treatment" for later analysis

#### Layer 2: Treatment Effect Estimation
**The Core Engine** — For each intervention, estimate the causal effect.

Techniques:
- **Propensity score matching** — find similar time periods WITHOUT the change as a control
- **Doubly-robust estimator** — combines outcome regression + propensity weighting (gold standard in causal inference)
  ```
  DR = E[(T - ps(X)) / (ps(X)(1 - ps(X))) × (Y - m(X))]
  ```
- **Bootstrap confidence intervals** — not just point estimates, real uncertainty quantification

Estimates:
- ATE (Average Treatment Effect) for each intervention
- Conditional ATE by segment (device, traffic source, time-of-day)
- Confidence intervals at 95% level

#### Layer 3: Confounder Detection
**Trust Verification** — Automatically flag when estimates are unreliable.

- Traffic source shift during intervention? Flag it.
- Day-of-week change? Adjust for it.
- Viral spike? Isolate it as a natural experiment.
- Uses causal DAGs (directed acyclic graphs) to model variable relationships
- Confoundedness score on every estimate (0-100%, where <70% gets a warning badge)

#### Layer 4: Causal Discovery
**Research Novelty** — Doesn't just test hypotheses you give it; DISCOVERS causal relationships.

- PC algorithm for structure learning from observational data
- Granger causality as initial screening
- Identifies: "Time-of-day has a direct causal effect on link clicks, independent of traffic volume"
- Natural experiment exploitation: when external shocks happen (viral share, algorithm change), these become quasi-experiments with free randomization

### Why CauseLink Is THE Feature for LinkForge

1. **Impossible to copy without causal ML expertise** — your competitive moat
2. **Connects to Causeway research** — same intellectual framework, applied to a concrete domain
3. **Self-hosted = privacy advantage** — causal inference runs locally, no external API needed
4. **$149 one-time purchase needs a moat** — themes and templates get copied; intelligence doesn't
5. **Smart Ordering proved the pattern** — same batch-compute + cache + API architecture

---

## Build Path

| Phase | What | Key Deliverables | Estimated Effort |
|---|---|---|---|
| **Phase 1** | Intervention Log + ATE Estimation | `interventions` table, treatment effect API, basic dashboard card | 1 session |
| **Phase 2** | Confounder Detection + Alerts | Confoundedness scoring, DAG builder, warning badges on estimates | 1 session |
| **Phase 3** | Causal Discovery + Natural Experiments | PC algorithm, Granger screening, discovery insights API | 1-2 sessions |
| **Phase 4** | Counterfactual What-If Simulation | "What would happen if I..." engine, simulation dashboard | 1 session |

### Phase 1: Detailed Implementation Plan

#### Database Migration (`016_causal_analytics.sql`)
- `interventions` table with JSONB snapshots
- `causal_effects` table for storing computed ATE estimates
- `causal_confounders` table for detected confounders
- RLS policies (profile owner read/write)

#### Intervention Logger (`lib/causal/interventions.ts`)
- Track all profile/link/social changes as structured events
- Before/after snapshots for diff analysis
- Async — doesn't block mutations
- Integration points:
  - `PATCH /api/profile` (theme changes, CSS changes)
  - `POST/PATCH/DELETE /api/links` (link add/edit/reorder/remove)
  - `POST/PATCH/DELETE /api/socials`

#### Treatment Effect Engine (`lib/causal/effects.ts`)
- `estimateTreatmentEffect()` — main function
- Propensity score model (logistic regression over covariates)
- Doubly-robust ATE estimator
- Bootstrap CI (1000 resamples, percentile method)
- Returns: ATE, 95% CI, p-value, sample sizes

#### Causal Insights API (`/api/causal/insights/route.ts`)
- GET endpoint returning latest causal effect estimates for a profile
- Each insight: intervention type, ATE, confidence interval, confoundedness score
- Admin-only access (same auth as Smart Ordering)

#### Admin Dashboard
- New "Insights" tab in admin
- Card: top interventions ranked by causal effect magnitude
- Badge: confoundedness warning on unreliable estimates
- Timeline: interventions plotted against metric changes

### Phase 2: Detailed Implementation Plan

#### Confounder Detection (`lib/causal/confounders.ts`)
- Detect common confounders: traffic source shifts, day-of-week effects, viral spikes
- Confoundedness score (0-100%) for each ATE estimate
- Flag estimates below 70% confoundedness threshold

#### Causal DAG Builder (`lib/causal/dag.ts`)
- Define known causal relationships (traffic source → visits, time-of-day → CTR)
- Auto-extend from data: detect when variables are conditionally dependent
- Render as interactive graph in admin

#### Admin Warnings
- Warning badges on insights with high confoundedness
- Explanation: "This estimate may be confounded by: traffic source shift (87% overlap)"
- Suggestion: "Wait 3 more days for better estimate" or "Try A/B testing this change"

### Phase 3: Detailed Implementation Plan

#### Causal Discovery (`lib/causal/discovery.ts`)
- PC algorithm: start with complete graph, remove edges via conditional independence tests
- Granger causality screening: time X predicts time Y beyond Y's own history
- Output: discovered causal edges with confidence scores
- Natural experiment detector: identify traffic spikes, referrer changes as quasi-experiments

#### Discovery Insights API (`/api/causal/discoveries/route.ts`)
- GET endpoint returning discovered causal relationships
- Each discovery: cause variable, effect variable, confidence, evidence type (observational/natural experiment)

### Phase 4: Detailed Implementation Plan

#### Counterfactual Engine (`lib/causal/counterfactual.ts`)
- Given a structural causal model, simulate "what would have happened if..."
- Uses do-calculus: P(Y | do(X=x))
- Confidence intervals on counterfactual predictions

#### What-If Dashboard
- Input: select an intervention type ("change button style", "reorder links")
- Output: predicted CTR change with confidence interval
- Compare scenarios: "what if I move this link to position 1?" vs "what if I change the title?"

---

## Key Files Reference

### Files from Sessions 1-3
- `supabase/migrations/015_smart_ordering.sql` — Smart ordering DB schema
- `lib/smart-ordering.ts` — buildSegmentKey(), getSmartOrderingStats(), computeSmartRankings()
- `lib/analytics.ts` — Device/browser detection, dashboard metrics aggregation
- `lib/sanitize.ts` — CSS sanitization with css-tree whitelist
- `lib/security.ts` — CSRF, SSRF validation, localhost/private IP checks
- `lib/logger.ts` — Structured logger with AsyncLocalStorage request ID
- `lib/constants.ts` — Shared csvSafe(), rate limit constants
- `lib/validations.ts` — zLink, zProfileUpdate, zSocialCreate schemas
- `lib/profile-cache.ts` — In-memory profile cache with TTL + stale cap
- `lib/supabase/admin.ts` — createAdminClient() (service role, bypasses RLS)
- `lib/supabase/readonly.ts` — createReadOnlyClient() (anon key, RLS applies)
- `lib/supabase/server.ts` — createClient() (SSR with cookies)
- `lib/supabase/auth.ts` — getAuthProfile() (auth guard + profile fetch)
- `middleware.ts` — Auth middleware, request ID generation
- `app/api/track/route.ts` — Core tracking endpoint
- `app/api/profile/route.ts` — Profile GET/PATCH with validation
- `components/admin/SettingsEditor.tsx` — Settings editor (now routes through API)
- `components/PublicPage.tsx` — Public page with smart ordering
- `components/admin/SmartOrderingStats.tsx` — Stats component

### New Files for CauseLink (Planned)
- `lib/causal/interventions.ts` — Intervention tracking
- `lib/causal/effects.ts` — Treatment effect estimation (propensity scores, doubly-robust)
- `lib/causal/confounders.ts` — Confounder detection
- `lib/causal/dag.ts` — Causal DAG builder
- `lib/causal/discovery.ts` — Causal discovery (PC algorithm, Granger)
- `lib/causal/counterfactual.ts` — Counterfactual simulation
- `supabase/migrations/016_causal_analytics.sql` — Interventions + causal tables
- `app/api/causal/insights/route.ts` — ATE estimates API
- `app/api/causal/discoveries/route.ts` — Causal discoveries API
- `app/api/causal/compute/route.ts` — Batch compute endpoint
- `components/admin/CausalInsights.tsx` — Insights dashboard card
- `components/admin/CausalDiscoveryGraph.tsx` — Interactive DAG visualization
- `components/admin/WhatIfSimulator.tsx` — Counterfactual simulator UI

---

## Outstanding Items (from Session 3)

- [ ] Apply `015_smart_ordering.sql` migration to production Supabase
- [ ] Remove `/api/emails/export` (superseded by `/api/export-emails`) — duplicate endpoint
- [ ] Add rate limiting to `/api/visitors` endpoint
- [ ] Add integration tests for SettingsEditor → `/api/profile` PATCH flow
- [ ] Consider E2E tests with Playwright for critical paths

---

## Success Metrics for CauseLink

- **Phase 1**: Every profile change logged as an intervention; ATE estimates computed within 24h
- **Phase 2**: Every estimate has a confoundedness score; <10% of estimates flagged as unreliable after 1 week of data
- **Phase 3**: At least 1 causal discovery per profile with 1000+ visitors
- **Phase 4**: What-if predictions accurate within 95% CI at least 80% of the time

---

## Competitive Landscape

| Feature | Linktree | Beacons | Carrd | Bio.link | **LinkForge** |
|---|---|---|---|---|---|
| Basic Analytics | ✓ | ✓ | ✗ | ✓ | ✓ |
| A/B Testing | Manual | Manual | ✗ | ✗ | — |
| Smart Ordering | ✗ | ✗ | ✗ | ✗ | **✓** |
| **Causal Analytics** | ✗ | ✗ | ✗ | ✗ | **✓** |
| Self-Hosted | ✗ | ✗ | ✗ | ✗ | **✓** |
| One-Time Purchase | ✗ | ✗ | ✓ | ✗ | **✓** |

**CauseLink is a category-creating feature.** It moves LinkForge from "Linktree alternative" to "the only link tool that tells you what actually works."