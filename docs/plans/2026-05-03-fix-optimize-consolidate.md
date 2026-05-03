# Fix, Optimize & Consolidate — LinkForge Quality Pass

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix 22 fire-and-forget error patterns, harden env var handling, add missing lint/format config, split monolithic files, and tighten the codebase for production.

**Architecture:** Security-first — env var validation at startup, structured logger for all error paths, ESLint flat config + Prettier, domain-split hooks, decomposed PublicPage. Zero regression. Every change is a targeted edit to existing files.

**Tech Stack:** TypeScript 6, Next.js 16, Supabase, Tailwind v4, shadcn/ui v4, Vitest, logger.ts (existing structured logger)

---

## Task 1: Add env var validation at startup

**Files:**
- Create: `lib/env.ts`
- Modify: `middleware.ts:10-11`
- Modify: `lib/supabase/client.ts:5-6`
- Modify: `lib/supabase/server.ts:8-9`
- Modify: `lib/supabase/admin.ts:3,6`
- Modify: `lib/supabase/readonly.ts:15-16`
- Modify: `lib/ranking-decision-token.ts:3`

**Step 1: Create the env validation module**

Write `lib/env.ts`:

```ts
const REQUIRED_ENV_VARS = {
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  TOKEN_SECRET: process.env.TOKEN_SECRET,
} as const;

type EnvKey = keyof typeof REQUIRED_ENV_VARS;

const missing: EnvKey[] = [];

for (const [key, value] of Object.entries(REQUIRED_ENV_VARS)) {
  if (!value) missing.push(key as EnvKey);
}

export function getEnv(key: EnvKey): string {
  const value = REQUIRED_ENV_VARS[key];
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${key}. ` +
      `Found ${missing.length} missing total: ${missing.join(", ")}. ` +
      `Copy .env.example to .env.local and set all values.`
    );
  }
  return value;
}

export function getOptionalEnv(key: string): string | undefined {
  return process.env[key] || undefined;
}

export function validateEnvAtStartup(): void {
  if (missing.length > 0) {
    throw new Error(
      `Cannot start: ${missing.length} required environment variables are missing: ${missing.join(", ")}. ` +
      `Copy .env.example to .env.local and set all values.`
    );
  }
}
```

Run: `npx tsx -e "require('./lib/env').validateEnvAtStartup()"` — should throw if env vars are missing. If you have .env.local set up, it should pass silently.

**Step 2: Update middleware.ts**

Replace lines 9-11:

```ts
// BEFORE
const supabase = createServerClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
```

```ts
// AFTER
import { getEnv } from "@/lib/env";
const supabase = createServerClient(
  getEnv("NEXT_PUBLIC_SUPABASE_URL"),
  getEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
```

**Step 3: Update all supabase client files**

`lib/supabase/client.ts`:
```ts
// BEFORE
process.env.NEXT_PUBLIC_SUPABASE_URL!,
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
// AFTER
import { getEnv } from "@/lib/env";
getEnv("NEXT_PUBLIC_SUPABASE_URL"),
getEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY")
```

`lib/supabase/server.ts` — same pattern as above.

`lib/supabase/admin.ts`:
```ts
// BEFORE
const SUPABASE_SERVICE_URL = process.env.SUPABASE_SERVICE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
// AFTER
import { getEnv, getOptionalEnv } from "@/lib/env";
const SUPABASE_SERVICE_URL = getOptionalEnv("SUPABASE_SERVICE_URL") || getEnv("NEXT_PUBLIC_SUPABASE_URL");
```

Replace `process.env.SUPABASE_SERVICE_ROLE_KEY!` with `getEnv("SUPABASE_SERVICE_ROLE_KEY")`.

`lib/supabase/readonly.ts` — same pattern as client.ts.

**Step 4: Update ranking-decision-token.ts**

Replace line 3:
```ts
// BEFORE
const SECRET = process.env.TOKEN_SECRET || "linkforge-dev-secret-change-in-prod";
// AFTER
import { getEnv } from "@/lib/env";
const SECRET = getEnv("TOKEN_SECRET");
```

This removes the hardcoded fallback secret entirely. If TOKEN_SECRET is missing, the app will throw at import time with a clear error.

**Step 5: Commit**

```bash
git add lib/env.ts lib/supabase/*.ts lib/ranking-decision-token.ts middleware.ts
git commit -m "fix: add env var validation at startup, remove hardcoded TOKEN_SECRET fallback"
```

---

## Task 2: Fix fire-and-forget .catch(console.error) in 7 API routes

**Files:**
- Modify: `app/api/links/route.ts`
- Modify: `app/api/links/[id]/route.ts`
- Modify: `app/api/links/reorder/route.ts`
- Modify: `app/api/socials/route.ts`
- Modify: `app/api/profile/route.ts`

**Step 1: Import logger in each file**

Each file needs:
```ts
import { logger } from "@/lib/logger";
```

**Step 2: Replace .catch(console.error) with structured logger**

For every `.catch(console.error)` found in API routes, replace with:

```ts
.catch((err) => {
  logger.error("Failed to log intervention", { error: String(err), interventionType: "link_update" });
})
```

The intervention type should match the context: `"link_create"`, `"link_delete"`, `"link_reorder"`, `"social_create"`, `"social_delete"`, `"profile_update"`.

Exact replacements:

`app/api/links/route.ts` line 73:
```ts
// BEFORE
).catch(console.error);
// AFTER
).catch((err) => {
  logger.error("Failed to log intervention", { error: String(err), interventionType: "link_create" });
});
```

`app/api/links/[id]/route.ts` lines 64 and 102:
```ts
// line 64 (PUT handler)
).catch((err) => {
  logger.error("Failed to log intervention", { error: String(err), interventionType: "link_update" });
});
// line 102 (DELETE handler)
).catch((err) => {
  logger.error("Failed to log intervention", { error: String(err), interventionType: "link_delete" });
});
```

`app/api/links/reorder/route.ts` line 53:
```ts
).catch((err) => {
  logger.error("Failed to log intervention", { error: String(err), interventionType: "link_reorder" });
});
```

`app/api/socials/route.ts` lines 86 and 126:
```ts
// line 86 (POST handler)
).catch((err) => {
  logger.error("Failed to log intervention", { error: String(err), interventionType: "social_create" });
});
// line 126 (DELETE handler)
).catch((err) => {
  logger.error("Failed to log intervention", { error: String(err), interventionType: "social_delete" });
});
```

`app/api/profile/route.ts` line 90:
```ts
).catch((err) => {
  logger.error("Failed to log intervention", { error: String(err), interventionType: "profile_update" });
});
```

**Step 3: Verify no .catch(console.error) remains**

Run: `rg "\.catch\(console\.error\)" app/ --no-filename`
Expected: 0 matches

**Step 4: Commit**

```bash
git add app/api/links/route.ts app/api/links/[id]/route.ts app/api/links/reorder/route.ts app/api/socials/route.ts app/api/profile/route.ts
git commit -m "fix: replace .catch(console.error) with structured logger for audit trail failures"
```

---

## Task 3: Fix silently swallowed .catch(() => {}) in UI components

**Files:**
- Modify: `components/PublicPage.tsx`
- Modify: `components/ServiceWorkerRegistration.tsx`

**Step 1: Fix PublicPage.tsx — empty catch blocks for visitor count**

Lines 90 and 98 both have `.catch(() => {})`. These silently swallow fetch failures for the visitor counter. They should not crash the page — the counter is non-critical — but let's at least log:

```ts
// BEFORE (line 90)
.catch(() => {});
// AFTER
.catch(() => { /* visitor counter is non-critical, ignore fetch failure */ });
```

Same for line 98. The behavior doesn't change — we just make the intent explicit with a comment.

**Step 2: Fix ServiceWorkerRegistration.tsx — empty catch**

Line 8:
```ts
// BEFORE
navigator.serviceWorker.register("/sw.js").catch(() => {});
// AFTER
navigator.serviceWorker.register("/sw.js").catch((err) => {
  console.warn("Service worker registration failed:", err);
});
```

SW failures are common in dev (hot reload causes registration conflicts) and in some browser modes. Logging at warn level is appropriate.

**Step 3: Commit**

```bash
git add components/PublicPage.tsx components/ServiceWorkerRegistration.tsx
git commit -m "fix: add comments and warn-level logging for non-critical .catch blocks"
```

---

## Task 4: Add ESLint flat config and Prettier config

**Files:**
- Create: `eslint.config.mjs`
- Create: `.prettierrc`
- Create: `.prettierignore`
- Create: `.gitattributes`

**Step 1: Write eslint.config.mjs**

```js
import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      "no-console": ["warn", { allow: ["warn", "error"] }],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
];

export default eslintConfig;
```

**Step 2: Write .prettierrc**

```json
{
  "semi": true,
  "singleQuote": false,
  "tabWidth": 2,
  "trailingComma": "es5",
  "printWidth": 100
}
```

**Step 3: Write .prettierignore**

```
.next
node_modules
public/sw.js
public/manifest.json
supabase
*.sql
```

**Step 4: Write .gitattributes**

```
* text=auto eol=lf
*.ts text eol=lf
*.tsx text eol=lf
*.js text eol=lf
*.json text eol=lf
*.css text eol=lf
*.sql text eol=lf
*.md text eol=lf
```

This fixes the CRLF warnings in git diff.

**Step 5: Run lint to verify**

```bash
npx next lint
```
Expected: Should pass. If there are warnings, fix them now.

**Step 6: Normalize line endings**

```bash
git add --renormalize .
```

**Step 7: Commit**

```bash
git add eslint.config.mjs .prettierrc .prettierignore .gitattributes
git commit -m "chore: add ESLint flat config, Prettier config, .gitattributes for LF line endings"
```

---

## Task 5: Document missing env vars in .env.example

**Files:**
- Modify: `.env.example`

**Step 1: Add missing env vars**

Add these lines to `.env.example` after the SUPABASE_SERVICE_URL line:

```
# Token signing secret for decision/click token HMAC (generate with: node -e "console.log(require('crypto').randomBytes(32).toString('base64'))")
TOKEN_SECRET=

# Public site URL for OG images, sitemap, and canonical URLs (e.g. https://your-slug.vercel.app)
NEXT_PUBLIC_SITE_URL=https://your-project.vercel.app

# Webhook signing secret (optional)
# Used when receiving inbound webhooks from external services
WEBHOOK_SECRET=
```

**Step 2: Commit**

```bash
git add .env.example
git commit -m "docs: add missing TOKEN_SECRET, NEXT_PUBLIC_SITE_URL, WEBHOOK_SECRET to .env.example"
```

---

## Task 6: Split hooks/useProfile.ts into domain files

**Files:**
- Create: `hooks/use-profile.ts`
- Create: `hooks/use-links.ts`
- Create: `hooks/use-socials.ts`
- Create: `hooks/use-emails.ts`
- Modify: `hooks/useProfile.ts` — re-export from new files for backward compat
- Modify: all files importing from `@/hooks/useProfile` (check imports)

**Step 1: Find all imports of useProfile**

Run: `rg "from.*hooks/useProfile" app/ components/ --no-filename`
Note the list of files and which hooks they import.

**Step 2: Create hooks/use-profile.ts**

Extract `fetchJSON`, `useProfile`, `useUpdateProfile`, `useAnalytics`:

```ts
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Profile } from "@/lib/types";

async function fetchJSON(url: string, options?: RequestInit) {
  const res = await fetch(url, options);
  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: "Request failed" }));
    throw new Error(error.error || "Request failed");
  }
  return res.json();
}

export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: () => fetchJSON("/api/profile"),
    select: (data) => data.profile as Profile,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (updates: Partial<Profile>) =>
      fetchJSON("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["profile"] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ["profile"] }),
  });
}

export function useAnalytics(days = 14) {
  return useQuery({
    queryKey: ["analytics", days],
    queryFn: () => fetchJSON(`/api/analytics?days=${days}`),
    staleTime: 30 * 1000,
  });
}
```

**Step 3: Create hooks/use-links.ts**

```ts
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Link } from "@/lib/types";

async function fetchJSON(url: string, options?: RequestInit) {
  const res = await fetch(url, options);
  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: "Request failed" }));
    throw new Error(error.error || "Request failed");
  }
  return res.json();
}

export function useLinks() {
  return useQuery({
    queryKey: ["links"],
    queryFn: () => fetchJSON("/api/links"),
    select: (data) => data.links as Link[],
  });
}

export function useCreateLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (link: Omit<Link, "id" | "profile_id" | "created_at" | "sort_order">) =>
      fetchJSON("/api/links", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(link) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["links"] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ["links"] }),
  });
}

export function useDeleteLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => fetchJSON(`/api/links?id=${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["links"] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ["links"] }),
  });
}
```

**Step 4: Create hooks/use-socials.ts**

```ts
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { SocialLink } from "@/lib/types";

async function fetchJSON(url: string, options?: RequestInit) {
  const res = await fetch(url, options);
  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: "Request failed" }));
    throw new Error(error.error || "Request failed");
  }
  return res.json();
}

export function useSocialLinks() {
  return useQuery({
    queryKey: ["social-links"],
    queryFn: () => fetchJSON("/api/socials"),
    select: (data) => data.socials as SocialLink[],
  });
}

export function useCreateSocialLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (link: { platform: string; url: string }) =>
      fetchJSON("/api/socials", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(link) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["social-links"] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ["social-links"] }),
  });
}

export function useDeleteSocialLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => fetchJSON(`/api/socials?id=${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["social-links"] }),
    onError: () => queryClient.invalidateQueries({ queryKey: ["social-links"] }),
  });
}
```

**Step 5: Create hooks/use-emails.ts**

```ts
import { useQuery } from "@tanstack/react-query";
import type { CollectedEmail } from "@/lib/types";

async function fetchJSON(url: string, options?: RequestInit) {
  const res = await fetch(url, options);
  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: "Request failed" }));
    throw new Error(error.error || "Request failed");
  }
  return res.json();
}

export function useEmails() {
  return useQuery({
    queryKey: ["emails"],
    queryFn: () => fetchJSON("/api/emails"),
    select: (data) => data.emails as CollectedEmail[],
  });
}
```

**Step 6: Update hooks/useProfile.ts to re-export for backward compat**

Replace entire file with:

```ts
export { useProfile, useUpdateProfile, useAnalytics } from "./use-profile";
export { useLinks, useCreateLink, useDeleteLink } from "./use-links";
export { useSocialLinks, useCreateSocialLink, useDeleteSocialLink } from "./use-socials";
export { useEmails } from "./use-emails";
```

**Step 7: Extract shared fetchJSON to hooks/fetch-json.ts**

Create `hooks/fetch-json.ts`:

```ts
export async function fetchJSON(url: string, options?: RequestInit) {
  const res = await fetch(url, options);
  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: "Request failed" }));
    throw new Error(error.error || "Request failed");
  }
  return res.json();
}
```

Then update the 4 new files to import `fetchJSON` from `./fetch-json` instead of redefining it.

**Step 8: Verify imports still work**

Run: `npx next build`
Expected: Build succeeds, no import errors.

**Step 9: Commit**

```bash
git add hooks/
git commit -m "refactor: split hooks/useProfile.ts into domain-specific files with backward-compat re-exports"
```

---

## Task 7: Update outdated dependencies (patch/minor only)

**Files:**
- Modify: `package.json`

**Step 1: Bump dependencies**

Run: `bun update` (or `npm update`)

Then manually bump these to latest:

```json
{
  "@supabase/ssr": "^0.10.2",
  "@supabase/supabase-js": "^2.105.1",
  "next": "^16.2.4",
  "react": "^19.2.5",
  "react-dom": "^19.2.5",
  "@tanstack/react-query": "^5.100.8",
  "lucide-react": "^1.14.0",
  "tailwindcss": "^4.2.4",
  "@tailwindcss/postcss": "^4.2.4",
  "typescript": "^6.0.3",
  "vitest": "^4.1.5"
}
```

Note: Keep Zod on v3 — v4 is a breaking change.

**Step 2: Verify build and tests**

```bash
bun install
bun run build
bun run test
```

Expected: Build succeeds, all tests pass.

**Step 3: Commit**

```bash
git add package.json bun.lockb
git commit -m "chore: update dependencies to latest patch/minor versions"
```

---

## Task 8: Decompose PublicPage.tsx — extract EmailCollector and CountdownBlock

**Files:**
- Create: `components/EmailCollector.tsx`
- Create: `components/LinkCard.tsx`
- Modify: `components/PublicPage.tsx`

**Step 1: Read PublicPage.tsx to understand current structure**

The component is 583 lines. Key sections to extract:
- Email collector form (inline JSX with state)
- Link card rendering (bento grid items with type variants)
- Countdown block

**Step 2: Extract EmailCollector**

Create `components/EmailCollector.tsx`:

```tsx
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

interface EmailCollectorProps {
  profileId: string;
  accent: string;
}

export function EmailCollector({ profileId, accent }: EmailCollectorProps) {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_type: "email_collect",
          profile_id: profileId,
          email,
        }),
      });
      setSubmitted(true);
    } catch {
      // silently ignore — email collection is best-effort
    } finally {
      setSubmitting(false);
    }
  };

  if (!email) return null; // hidden state — caller handles visibility

  if (submitted) {
    return (
      <div className="bento-item rounded-2xl p-6 text-center" style={{ backgroundColor: "var(--bg2)", borderColor: "var(--border)" }}>
        <p className="text-sm" style={{ color: "var(--text)" }}>Thanks for subscribing!</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="bento-item rounded-2xl p-6" style={{ backgroundColor: "var(--bg2)", borderColor: "var(--border)" }}>
      <div className="flex gap-2">
        <input
          type="email"
          required
          placeholder="your@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="flex-1 rounded-lg px-3 py-2 text-sm outline-none"
          style={{ backgroundColor: "var(--bg3)", color: "var(--text)", border: `1px solid var(--border)` }}
        />
        <Button type="submit" disabled={submitting} className="text-xs">
          {submitting ? "..." : "Subscribe"}
        </Button>
      </div>
    </form>
  );
}
```

**Step 3: Extract LinkCard**

(Only if it significantly reduces PublicPage — check if link rendering logic is highly coupled with the parent state. If it is, skip this extraction and note in plan.)

**Step 4: Update PublicPage.tsx to use EmailCollector**

Replace the inline email form JSX with:

```tsx
{profile.collect_emails && <EmailCollector profileId={profile.id} accent={accent} />}
```

**Step 5: Verify build**

```bash
npx next build
```

**Step 6: Commit**

```bash
git add components/EmailCollector.tsx components/PublicPage.tsx
git commit -m "refactor: extract EmailCollector component from PublicPage"
```

---

## Task 9: Add vitest coverage thresholds

**Files:**
- Modify: `vitest.config.ts`

**Step 1: Add coverage config**

Read current vitest.config.ts, then add coverage:

```ts
export default defineConfig({
  test: {
    environment: "node",
    exclude: ["**/e2e/**", "**/node_modules/**"],
    coverage: {
      provider: "v8",
      thresholds: {
        lines: 50,
        functions: 50,
        branches: 40,
        statements: 50,
      },
      include: ["lib/**", "app/api/**"],
      exclude: ["**/*.test.ts", "**/*.spec.ts"],
    },
  },
  resolve: {
    alias: { "@": new URL("./", import.meta.url).pathname },
  },
});
```

These thresholds are intentionally conservative — they cover the library and API code that already has tests, without penalizing un-tested UI components.

**Step 2: Run coverage**

```bash
bun run test -- --coverage
```

Expected: Should pass thresholds (lib/ and api/ already have solid test coverage).

**Step 3: Commit**

```bash
git add vitest.config.ts
git commit -m "test: add vitest coverage thresholds for lib/ and app/api/"
```

---

## Task 10: Fix client-side error handling in remaining components

**Files:**
- Modify: `components/admin/SmartOrderingStats.tsx`
- Modify: `components/admin/CausalInsights.tsx`
- Modify: `components/admin/LinksManager.tsx`
- Modify: `components/SetupWizard.tsx`
- Modify: `components/admin/SettingsEditor.tsx`
- Modify: `components/admin/AppearanceEditor.tsx`

**Step 1: SmartOrderingStats.tsx line 31**

```tsx
// BEFORE
.catch(() => setFetchError(true));
// AFTER
.catch(() => {
  console.warn("Failed to fetch smart ordering stats");
  setFetchError(true);
});
```

**Step 2: CausalInsights.tsx line 51**

```tsx
// BEFORE
.catch(() => setLoading(false));
// AFTER
.catch(() => {
  console.warn("Failed to fetch causal insights");
  setLoading(false);
});
```

**Step 3: LinksManager.tsx line 37**

```tsx
// BEFORE
}).catch(() => {
  setLinks(links);
});
// AFTER
}).catch(() => {
  console.warn("Failed to reorder links, reverting");
  setLinks(links);
});
```

**Step 4: SetupWizard.tsx — 4 catch blocks**

Line 36:
```tsx
// BEFORE
.catch(() => { /* ignore */ });
// AFTER
.catch(() => { /* migration SQL fetch is non-critical in production */ });
```

Line 40:
```tsx
// BEFORE
.catch(() => setStep("account"));
// AFTER
.catch(() => {
  console.warn("Setup check failed, falling back to account step");
  setStep("account");
});
```

Line 257:
```tsx
// BEFORE
}).catch(() => {
  setCopied(false);
});
// AFTER
}).catch(() => {
  console.warn("Clipboard write failed");
  setCopied(false);
});
```

Line 284:
```tsx
// BEFORE
.catch(() => setStep("schema"));
// AFTER
.catch(() => {
  console.warn("Schema check RPC failed, showing schema step");
  setStep("schema");
});
```

**Step 5: SettingsEditor.tsx lines 41 and 79 — JSON parse fallback**

These use `.catch(() => null)` which is a reasonable pattern — the fallback triggers the `!res.ok` branch which shows an alert. Add a comment to clarify:

```tsx
// line 41
const data = await res.json().catch(() => null); // if JSON parse fails, alert below handles it
// line 79 (same pattern, add same comment)
```

**Step 6: AppearanceEditor.tsx line 40**

```tsx
// BEFORE
const data = await res.json().catch(() => ({ error: "Failed to save" }));
// AFTER
const data = await res.json().catch(() => ({ error: "Failed to save" })); // fallback error if JSON parse fails
```

**Step 7: Commit**

```bash
git add components/admin/SmartOrderingStats.tsx components/admin/CausalInsights.tsx components/admin/LinksManager.tsx components/SetupWizard.tsx components/admin/SettingsEditor.tsx components/admin/AppearanceEditor.tsx
git commit -m "fix: add console.warn to silent catch blocks in admin components"
```

---

## Task 11: Final verification — lint, test, build

**Files:** None (verification only)

**Step 1: Run lint**

```bash
npx next lint
```
Expected: 0 errors, 0 warnings.

**Step 2: Run tests**

```bash
bun run test
```
Expected: All tests pass.

**Step 3: Run full build**

```bash
npx next build
```
Expected: Successful production build, no errors.

**Step 4: Check that no .catch(console.error) remains in app/**

```bash
rg "\.catch\(console\.error\)" app/ lib/ components/ --no-filename
```
Expected: Only `components/admin/QRCode.tsx:33` remains (client-side QR gen, acceptable to leave as-is since it's best-effort UI).

**Step 5: Check that no `!` assertion remains on env vars**

```bash
rg "process\.env\.\w+!" lib/ middleware.ts --no-filename
```
Expected: 0 matches.

**Step 6: Final commit**

```bash
git add -A
git status
git commit -m "chore: final verification pass — lint, test, build all green"
```
