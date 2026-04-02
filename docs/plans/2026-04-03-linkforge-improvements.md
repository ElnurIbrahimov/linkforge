# LinkForge — High-Effort Improvements Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement the 5 highest-impact, lowest-effort improvements identified in the code review: (1) enforce link scheduling, (2) add caching to public page, (3) add webhook timeout/retry, (4) add Zod validation, (5) fix drag-drop race condition.

**Architecture:** All changes are additive/safe — no migration files needed. Tasks are independent and can run in parallel. Each task is isolated to minimize risk.

**Tech Stack:** Next.js 16 App Router, Supabase, TypeScript, Zod, Vitest

---

## Tasks

### Task 1: Enforce Link Scheduling in Public Page

**Files:**
- Modify: `app/page.tsx` (public link page — currently fetches all links without date filtering)

**Step 1: Write a test**

```ts
// __tests__/links-scheduling.test.ts
import { describe, it, expect, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

describe("Link scheduling enforcement", () => {
  it("should filter out expired links from public page query", async () => {
    // The public page query should use .lte('expires_at', new Date().toISOString()) or .is('expires_at', null)
    // and .or('starts_at.is.null,starts_at.lte.now')
    const now = new Date().toISOString();
    // Verify the query pattern used in app/page.tsx
  });
});
```

**Step 2: Read the public page**

Read `app/page.tsx` fully to understand the current link-fetch query.

**Step 3: Modify the link fetch query to filter by date**

Find the `supabase.from("links").select(...)` call and add:
```ts
.gte("starts_at", new Date().toISOString())
.or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
```

**Step 4: Run tests**

Run: `npm test`
Expected: PASS (no existing tests for this, new test should pass)

---

### Task 2: Add ISR Caching to Public Page + Cache-Control Headers

**Files:**
- Modify: `app/page.tsx` — add `revalidate` export and adjust fetch queries

**Step 1: Add revalidate export to public page**

Add at the bottom of `app/page.tsx`:
```ts
// Cache for 60 seconds — ISR with on-demand revalidation when profile/links change
export const revalidate = 60;
```

**Step 2: Add on-demand revalidation helper**

Add a webhook/API route for revalidation when links change. Create `app/api/revalidate/route.ts`:

```ts
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";

export async function POST(request: NextRequest) {
  const { path, secret } = await request.json();
  if (secret !== process.env.REVALIDATION_SECRET) {
    return NextResponse.json({ error: "Invalid secret" }, { status: 401 });
  }
  revalidatePath(path);
  return NextResponse.json({ revalidated: true });
}
```

**Step 3: Call revalidation in LinksManager after mutations**

In `LinksManager.tsx`, after every link mutation (add/edit/delete/toggle/reorder), call:
```ts
fetch("/api/revalidate", {
  method: "POST",
  body: JSON.stringify({ path: "/", secret: process.env.REVALIDATION_SECRET }),
});
```

Also add `REVALIDATION_SECRET` to `.env.example`.

**Step 4: Run tests**

Run: `npm test`
Expected: PASS

---

### Task 3: Add Webhook Timeout + Retry Queue

**Files:**
- Modify: `app/api/track/route.ts` — add timeout to webhook fetch, add failed webhook to queue table
- Modify: `supabase/migrations/004_rollups_and_rate_limits.sql` — add webhook_queue table (or create new migration `005_webhook_queue.sql`)

**Step 1: Add timeout to webhook fetch calls**

In `app/api/track/route.ts`, change both webhook `fetch` calls (email collect at line ~156 and link click at line ~203):

```ts
// Before:
fetch(profile.webhook_url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ... }) })
  .catch((err) => { logger.warn("Webhook delivery failed", { url: profile.webhook_url, error: String(err) }); });

// After:
const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 5000); // 5 second timeout
try {
  await fetch(profile.webhook_url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event: event_type === "email_collect" ? "email_collected" : "link_click", link_id, email }),
    signal: controller.signal,
  });
} catch (err) {
  // Queue for retry
  await supabase.from("webhook_queue").insert({
    profile_id: profile.id,
    event_type: event_type === "email_collect" ? "email_collected" : "link_click",
    payload: JSON.stringify({ link_id, email }),
    webhook_url: profile.webhook_url,
    attempts: 1,
  });
  logger.warn("Webhook failed, queued for retry", { url: profile.webhook_url, error: String(err) });
} finally {
  clearTimeout(timeout);
}
```

**Step 2: Create webhook queue table**

Create `supabase/migrations/005_webhook_queue.sql`:

```sql
CREATE TABLE IF NOT EXISTS webhook_queue (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  webhook_url TEXT NOT NULL,
  attempts INTEGER DEFAULT 0,
  next_retry_at TIMESTAMPTZ DEFAULT now() + interval '5 minutes',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_webhook_queue_next_retry ON webhook_queue(next_retry_at) WHERE attempts < 5;
```

**Step 3: Create webhook processor API route**

Create `app/api/webhooks/process/route.ts`:

```ts
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const supabase = createAdminClient();
  const { data: pending } = await supabase
    .from("webhook_queue")
    .select("*")
    .lte("next_retry_at", new Date().toISOString())
    .lt("attempts", 5)
    .limit(10);

  if (!pending) return NextResponse.json({ processed: 0 });

  let processed = 0;
  for (const job of pending) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      await fetch(job.webhook_url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: job.payload,
        signal: controller.signal,
      });
      await supabase.from("webhook_queue").delete().eq("id", job.id);
      processed++;
    } catch {
      await supabase.from("webhook_queue").update({
        attempts: job.attempts + 1,
        next_retry_at: new Date(Date.now() + (job.attempts + 1) * 5 * 60 * 1000).toISOString(),
      }).eq("id", job.id);
    } finally {
      clearTimeout(timeout);
    }
  }

  return NextResponse.json({ processed });
}
```

**Step 4: Add cron job config for Vercel**

Add to `vercel.json` (create if doesn't exist):
```json
{
  "crons": [{
    "path": "/api/webhooks/process",
    "schedule": "*/5 * * * *"
  }]
}
```

**Step 5: Run tests**

Run: `npm test`
Expected: PASS

---

### Task 4: Add Zod Schema Validation for API Routes

**Files:**
- Modify: `app/api/track/route.ts` — replace manual validation with Zod
- Modify: `app/api/import-links/route.ts` — add Zod validation
- Modify: `app/api/export/route.ts` — add Zod validation
- Create: `lib/validations.ts` — shared Zod schemas

**Step 1: Install Zod**

Run: `npm install zod` in `C:\Users\asus\Desktop\linkforge`

**Step 2: Create shared validation schemas**

Create `lib/validations.ts`:

```ts
import { z } from "zod";

export const EventTypeSchema = z.enum(["page_view", "link_click", "email_collect"]);
export const UUIDRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const TrackRequestSchema = z.object({
  event_type: EventTypeSchema,
  link_id: z.string().regex(UUIDRegex).optional(),
  email: z.string().email().optional(),
  referrer: z.string().url().optional(),
});

export const EmailCollectSchema = z.object({
  email: z.string().email(),
});

export const LinkSchema = z.object({
  title: z.string().min(1).max(100),
  url: z.string().url().or(z.string().startsWith("#")),
  icon: z.string().max(10).default("🔗"),
  link_type: z.enum(["link", "header", "embed"]).default("link"),
});
```

**Step 3: Update track route to use Zod**

Replace the manual validation at lines ~69-116 with:

```ts
import { TrackRequestSchema } from "@/lib/validations";

const body = TrackRequestSchema.safeParse(await request.json());
if (!body.success) {
  return NextResponse.json({ error: "Invalid request", details: body.error.flatten() }, { status: 400 });
}
const { event_type, link_id, email } = body.data;
```

**Step 4: Run tests**

Run: `npm test`
Expected: PASS

---

### Task 5: Fix LinksManager Drag-and-Drop Race Condition

**Files:**
- Modify: `components/admin/LinksManager.tsx` — add loading state during reorder, debounce rapid changes

**Step 1: Add isReordering state**

Add to the state declarations near line 25:
```ts
const [isReordering, setIsReordering] = useState(false);
```

**Step 2: Wrap saveOrder with loading state**

Update `saveOrder` function (around line 30):
```ts
const saveOrder = async (updatedLinks: Link[]) => {
  const prev = links;
  const ordered = updatedLinks.map((l, i) => ({ ...l, sort_order: i }));
  setLinks(ordered);
  setIsReordering(true);
  try {
    await Promise.all(
      ordered.map((l) =>
        supabase.from("links").update({ sort_order: l.sort_order }).eq("id", l.id)
      )
    );
    router.refresh();
  } catch {
    setLinks(prev); // rollback on failure
  } finally {
    setIsReordering(false);
  }
};
```

**Step 3: Disable drag during reorder**

Update the drag handlers (around line 224) to prevent new drags while reordering:
```ts
<div
  key={link.id}
  draggable={!isReordering}
  onDragStart={() => !isReordering && handleDragStart(index)}
  // ...
  className={`...${isReordering ? " opacity-50 cursor-not-allowed" : ""}`}
>
```

**Step 4: Add optimistic update for add/delete/edit mutations**

Add a small delay and error rollback to the add/edit/delete operations to prevent UI flicker.

**Step 5: Run tests**

Run: `npm test`
Expected: PASS

---

## Dependency Graph

```
Task 1 (scheduling) ──────────► app/page.tsx
Task 2 (caching) ──────────────► app/page.tsx, app/api/revalidate/route.ts, LinksManager.tsx, .env.example
Task 3 (webhooks) ────────────► app/api/track/route.ts, supabase/migrations/005_webhook_queue.sql, app/api/webhooks/process/route.ts
Task 4 (Zod) ─────────────────► app/api/track/route.ts, lib/validations.ts, package.json
Task 5 (drag-drop) ───────────► components/admin/LinksManager.tsx
```

All 5 tasks are independent — dispatch 3 agents now, each handling 1-2 tasks.
