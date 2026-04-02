# LinkForge — Round 2 Improvements Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix the 8 highest-priority security and reliability issues from the second-pass review.

**Architecture:** All changes are safe/isolated. Tasks are independent and can run in parallel.

**Tech Stack:** Next.js 16 App Router, Supabase, TypeScript, Vitest

---

## Tasks

### Task 1: Add RLS to webhook_queue + Auth to /api/webhooks/process + Fix Rate Limiter

**Files:**
- Modify: `supabase/migrations/005_webhook_queue.sql` — add RLS policies
- Modify: `app/api/webhooks/process/route.ts` — add admin auth + constant for max retries
- Modify: `app/api/track/route.ts` — remove dangerous in-memory fallback, make SQL primary

**Step 1: Read the current webhook queue migration**

Read `supabase/migrations/005_webhook_queue.sql`.

**Step 2: Add RLS policies to webhook_queue**

Update the migration file to add after the table creation:

```sql
-- Enable RLS
ALTER TABLE webhook_queue ENABLE ROW LEVEL SECURITY;

-- Service role (admin API) has full access
CREATE POLICY "Service role full access" ON webhook_queue
  FOR ALL USING (auth.role() = 'service_role');

-- Profile owner can read their own queued jobs
CREATE POLICY "Owner can read own queue" ON webhook_queue
  FOR SELECT USING (profile_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));
```

**Step 3: Add auth to webhook processor**

Read `app/api/webhooks/process/route.ts`, then replace the content:

```ts
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { WEBHOOK_MAX_RETRIES } from "@/lib/constants";

export async function GET(request: Request) {
  // Verify cron secret to prevent unauthorized triggering
  const authHeader = request.headers.get("authorization");
  const expectedSecret = process.env.WEBHOOK_PROCESS_SECRET;
  
  if (!expectedSecret || authHeader !== `Bearer ${expectedSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const { data: pending } = await supabase
    .from("webhook_queue")
    .select("*")
    .lte("next_retry_at", new Date().toISOString())
    .lt("attempts", WEBHOOK_MAX_RETRIES)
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

**Step 4: Add WEBHOOK_MAX_RETRIES constant**

Read `lib/constants.ts`, then add:

```ts
/** Webhook retry settings */
export const WEBHOOK_MAX_RETRIES = 5;
export const WEBHOOK_RETRY_DELAY_MS = 5 * 60 * 1000; // 5 minutes
```

Also add `WEBHOOK_PROCESS_SECRET` to `.env.example`.

**Step 5: Fix rate limiter — remove dangerous in-memory fallback**

Read `app/api/track/route.ts`. Find the `isRateLimitedPersistent` function and modify it so that if the SQL RPC fails, it **rejects the request** instead of falling back to the in-memory limiter:

```ts
async function isRateLimitedPersistent(
  supabase: ReturnType<typeof createAdminClient>,
  rateKey: string,
): Promise<boolean> {
  const { data, error } = await supabase.rpc("consume_request_rate_limit", {
    p_key: rateKey,
    p_limit: RATE_LIMIT,
    p_window_ms: RATE_WINDOW_MS,
  });

  if (error || !data || typeof data !== "object") {
    // DO NOT fall back to in-memory — reject the request instead
    logger.error("Rate limiter RPC unavailable, rejecting request", { 
      error: error?.message || "missing SQL function" 
    });
    return true; // treat as rate limited
  }

  return data.allowed === false;
}
```

Then remove the `isRateLimited` function and the module-level `rateMap` entirely since they should no longer be used.

**Step 6: Run tests**

Run: `npm test`
Expected: PASS

---

### Task 2: Analytics + Rate Limits Table Cleanup (Cron Jobs)

**Files:**
- Create: `app/api/cron/cleanup/route.ts` — handles all periodic cleanup
- Modify: `vercel.json` — add cron schedules
- Create: `supabase/migrations/006_cleanup_cron.sql` — SQL function + cron trigger

**Step 1: Create cleanup API route**

Create `app/api/cron/cleanup/route.ts`:

```ts
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

const CRON_SECRET = process.env.CRON_SECRET;

export async function POST(request: Request) {
  if (!CRON_SECRET || request.headers.get("authorization") !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const results: Record<string, number> = {};

  // Cleanup old analytics_events (archive to analytics_events_archive, then delete)
  // Only archive if archive table exists
  const { data: archiveCheck } = await supabase.rpc("pg_table_exists", {
    table_name: "analytics_events_archive",
  });

  if (archiveCheck) {
    // Copy events older than 90 days to archive
    const { data: archived } = await supabase.rpc("archive_old_analytics_events", {
      retention_days: 90,
    });
    results.archived = Number(archived ?? 0);

    // Delete events older than 90 days (already in archive)
    const { data: deleted } = await supabase.rpc("cleanup_old_analytics_events", {
      retention_days: 90,
    });
    results.deleted = Number(deleted ?? 0);
  }

  // Cleanup old rate limit entries
  const { data: rateLimitsDeleted } = await supabase
    .from("request_rate_limits")
    .delete()
    .lt("updated_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
  results.rateLimitsDeleted = Array.isArray(rateLimitsDeleted) ? rateLimitsDeleted.length : 0;

  // Cleanup failed webhook jobs (> 5 attempts)
  const { data: webhooksDeleted } = await supabase
    .from("webhook_queue")
    .delete()
    .gte("attempts", 5);
  results.webhooksDeleted = Array.isArray(webhooksDeleted) ? webhooksDeleted.length : 0;

  return NextResponse.json({ ok: true, results });
}
```

**Step 2: Create cleanup SQL migration**

Create `supabase/migrations/006_cleanup_cron.sql`:

```sql
-- Archive function: moves old events to archive table (if it exists)
CREATE OR REPLACE FUNCTION archive_old_analytics_events(retention_days INTEGER DEFAULT 90)
RETURNS INTEGER AS $$
DECLARE
  cutoff TIMESTAMPTZ := now() - (retention_days || ' days')::INTERVAL;
  archived_count INTEGER := 0;
BEGIN
  -- Only run if archive table exists
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'analytics_events_archive') THEN
    INSERT INTO analytics_events_archive
    SELECT * FROM analytics_events
    WHERE created_at < cutoff
    ON CONFLICT DO NOTHING;
    
    GET DIAGNOSTICS archived_count = ROW_COUNT;
  END IF;
  RETURN archived_count;
END;
$$ LANGUAGE plpgsql;

-- Delete function: removes archived events
CREATE OR REPLACE FUNCTION cleanup_old_analytics_events(retention_days INTEGER DEFAULT 90)
RETURNS INTEGER AS $$
DECLARE
  cutoff TIMESTAMPTZ := now() - (retention_days || ' days')::INTERVAL;
  deleted_count INTEGER := 0;
BEGIN
  DELETE FROM analytics_events
  WHERE created_at < cutoff;
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Cron trigger: auto-run cleanup daily at 3am UTC
-- Note: Requires pg_cron extension enabled on Supabase
-- SELECT cron.schedule('analytics-cleanup', '0 3 * * *', 'SELECT cleanup_old_analytics_events(90)');
```

**Step 3: Update vercel.json with cleanup cron**

Read existing `vercel.json` (if it exists), then update:

```json
{
  "crons": [
    {
      "path": "/api/webhooks/process",
      "schedule": "*/5 * * * *"
    },
    {
      "path": "/api/cron/cleanup",
      "schedule": "0 3 * * *"
    }
  ]
}
```

**Step 4: Add CRON_SECRET to .env.example**

Read `.env.example`, then add:

```
# Cron job authentication secret (generate with: openssl rand -base64 32)
CRON_SECRET=
```

**Step 5: Run tests**

Run: `npm test`
Expected: PASS

---

### Task 3: OG Image Error Handling + Session Expiry + Link Import SSRF + Missing Indexes

**Files:**
- Modify: `app/api/og/route.tsx` — wrap in try/catch with fallback
- Modify: `app/api/import-links/route.ts` — add SSRF protection (hostname/IP blocklist)
- Modify: `components/SetupWizard.tsx` — show full migration SQL
- Create: `supabase/migrations/007_add_indexes.sql` — missing indexes
- Modify: `middleware.ts` — add session expiry flash message

**Step 1: Fix OG image route error handling**

Read `app/api/og/route.tsx`, then wrap the ImageResponse in try/catch:

```tsx
// Before the ImageResponse call (around line 44), add:
let fonts: Font[] = [];
try {
  fonts = await fontPromise;
} catch {
  // Font loading failed — continue with default font
}

try {
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          justifyContent: "center",
          width: "100%",
          height: "100%",
          background,
          padding: "60px 80px",
        }}
      >
        {/* ... rest of JSX unchanged ... */}
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts,
    },
  );
} catch (error) {
  // Last-resort fallback — plain colored image
  return new ImageResponse(
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 1200, height: 630, background: "#0f0c29", color: "#fff", fontSize: 48 }}>LinkForge</div>,
    { width: 1200, height: 630 }
  );
}
```

**Step 2: Fix Link Import SSRF protection**

Read `app/api/import-links/route.ts`. Find the URL-fetching section (around line 31) and add SSRF protection before the fetch:

```ts
// Add before the fetch call at line ~31:
function isBlockedHostname(url: string): boolean {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    
    // Block localhost and private IPs
    const blocked = [
      "localhost", "127.0.0.1", "::1",
      host.startsWith("10."),
      host.startsWith("192.168."),
      host.startsWith("172.16."), host.startsWith("172.17."), host.startsWith("172.18."), host.startsWith("172.19."),
      host.startsWith("172.2"), host.startsWith("172.30."), host.startsWith("172.31."),
      host.endsWith(".internal"),
      host === "0.0.0.0",
    ];
    if (blocked.some(Boolean)) return true;
    
    // Block known SSRF-safe list
    const blockedDomains = ["metadata.google.internal", "169.254.169.254", "metadata.aws"];
    if (blockedDomains.includes(host)) return true;
    
    return false;
  } catch {
    return true; // Block malformed URLs
  }
}
```

Then before the fetch call, add:
```ts
if (isBlockedHostname(link.url)) {
  continue; // Skip blocked URLs
}
```

**Step 3: Add missing database indexes**

Create `supabase/migrations/007_add_indexes.sql`:

```sql
-- Index for email deduplication lookup
CREATE INDEX IF NOT EXISTS idx_collected_emails_profile ON collected_emails(profile_id);

-- Index for analytics_events profile + date queries (common path)
CREATE INDEX IF NOT EXISTS idx_analytics_events_profile_created
  ON analytics_events(profile_id, created_at DESC);

-- Index for webhook_queue pending lookups
CREATE INDEX IF NOT EXISTS idx_webhook_queue_pending
  ON webhook_queue(next_retry_at) WHERE attempts < 5;

-- Index for links profile lookup
CREATE INDEX IF NOT EXISTS idx_links_profile ON links(profile_id);
```

**Step 4: Fix Setup Wizard — load full migration SQL**

Read `components/SetupWizard.tsx` around lines 237-264. Replace the hardcoded `migrationSQL` preview with a fetch from the actual migration files:

```tsx
// In the SetupWizard component, change the SQL preview section to:
// Remove the hardcoded `migrationSQL` string
// Instead, fetch the combined SQL from an API or include it as a static import

// Best approach: create a static file with the full migration SQL
// and import it directly (no fetch needed for server component)

const FULL_MIGRATION_SQL = `
// Paste content of all 4 migration files combined here
${migration1}
${migration2}
${migration3}
${migration4}
`;

// Or better: create a lib/get-full-migration.ts that reads the files
```

Actually, the cleanest approach for Next.js is to create a server-side helper that combines the files at build time. Create `lib/get-full-migration.ts`:

```ts
import fs from "fs";
import path from "path";

export function getFullMigrationSQL(): string {
  const migrationsDir = path.join(process.cwd(), "supabase", "migrations");
  const files = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith(".sql"))
    .sort();
  
  return files.map(f => fs.readFileSync(path.join(migrationsDir, f), "utf-8")).join("\n\n");
}
```

Then in `SetupWizard.tsx` (which is a client component), you can't use fs. Instead, create an API route `app/api/setup/migration-sql/route.ts`:

```ts
import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET() {
  const migrationsDir = path.join(process.cwd(), "supabase", "migrations");
  const files = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith(".sql"))
    .sort();
  
  const sql = files.map(f => fs.readFileSync(path.join(migrationsDir, f), "utf-8")).join("\n\n");
  return NextResponse.json({ sql });
}
```

Then in `SetupWizard.tsx`, fetch `/api/setup/migration-sql` when step 1 renders.

**Step 5: Add session expiry flash message**

Read `middleware.ts` (or create if doesn't exist in root). Add session expiry detection:

```ts
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  // Check for expired session cookie
  const sessionExpiry = request.cookies.get("sb-sessionExpiry");
  if (sessionExpiry && Date.now() > Number(sessionExpiry.value)) {
    // Clear the cookie
    const response = NextResponse.redirect(new URL("/login?expired=1", request.url));
    response.cookies.delete("sb-sessionExpiry");
    return response;
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
```

**Step 6: Run tests**

Run: `npm test`
Expected: PASS

---

## Dependency Graph

```
Task 1 ──► webhook_queue RLS + auth, rate limiter fix
Task 2 ──► cleanup cron + SQL functions
Task 3 ──► OG error handling, SSRF fix, indexes, migration SQL, session expiry
```

All 3 tasks are independent — dispatch 3 agents now, each handling 1 task.
