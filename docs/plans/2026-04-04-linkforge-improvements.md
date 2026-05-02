# LinkForge Improvements Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix QR code privacy leak, add collected emails UI, fix broken tests, add link unfurling preview, add keyboard shortcuts, custom OG image upload, data retention, and PWA manifest.

**Architecture:** Each improvement is implemented as a standalone feature. QR code replaced with local generation. Emails get a new admin page. Tests fixed with proper mocking. Unfurling via new API route. Shortcuts via React context. OG image via existing Supabase storage. Retention via cron. PWA via manifest + service worker.

**Tech Stack:** Next.js 16, Supabase, Tailwind, qrcode package, React Context for shortcuts.

---

## Task 1: QR Code Privacy Fix

**Files:**
- Modify: `components/admin/QRCode.tsx`
- Install: `qrcode` npm package

**Step 1: Install qrcode package**

Run: `cd C:\Users\asus\Desktop\linkforge ; npm install qrcode @types/qrcode`
Expected: Package added to package.json

**Step 2: Rewrite QRCode.tsx to use local generation**

Replace the current file content with:

```tsx
"use client";

import { useEffect, useRef } from "react";

interface Props {
  url: string;
  size?: number;
}

export function QRCode({ url, size = 200 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    import("qrcode").then(({ default: QRCode }) => {
      QRCode.toCanvas(canvas, url, {
        width: size,
        margin: 2,
        color: { dark: "#fafafa", light: "#09090b" },
      });
    });
  }, [url, size]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = "linkforge-qr.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        className="rounded-xl border"
        style={{ borderColor: "var(--border)" }}
      />
      <button
        onClick={handleDownload}
        className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs transition-colors hover:border-[var(--text3)]"
        style={{ borderColor: "var(--border)", color: "var(--text2)" }}
      >
        📥 Download QR Code
      </button>
    </div>
  );
}
```

**Step 3: Test it compiles**

Run: `cd C:\Users\asus\Desktop\linkforge ; npx tsc --noEmit`
Expected: No errors related to QRCode

---

## Task 2: Collected Emails Admin UI

**Files:**
- Create: `app/admin/emails/page.tsx`
- Create: `app/api/emails/route.ts`
- Create: `app/api/emails/export/route.ts`
- Modify: `components/admin/AdminSidebar.tsx` (add Emails nav item)

**Step 1: Create emails API route**

Create `app/api/emails/route.ts`:

```ts
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("user_id", user.id)
    .single();

  if (!profile) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { data: emails } = await supabase
    .from("collected_emails")
    .select("*")
    .eq("profile_id", profile.id)
    .order("created_at", { ascending: false });

  return NextResponse.json({ emails });
}
```

**Step 2: Create export API route**

Create `app/api/emails/export/route.ts`:

```ts
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("user_id", user.id)
    .single();

  if (!profile) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { data: emails } = await supabase
    .from("collected_emails")
    .select("email, created_at")
    .eq("profile_id", profile.id)
    .order("created_at", { ascending: false });

  const csv = "email,collected_at\n" + 
    emails!.map(e => `${e.email},${e.created_at}`).join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": "attachment; filename=collected-emails.csv",
    },
  });
}
```

**Step 3: Create emails admin page**

Create `app/admin/emails/page.tsx`:

```tsx
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";

export default async function EmailsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("user_id", user.id)
    .single();

  if (!profile) redirect("/setup");

  const { data: emails } = await supabase
    .from("collected_emails")
    .select("*")
    .eq("profile_id", profile.id)
    .order("created_at", { ascending: false });

  const total = emails?.length ?? 0;
  const verified = emails?.filter(e => e.verified).length ?? 0;

  return (
    <AdminShell>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="mb-1 text-2xl font-bold tracking-tight">Collected Emails</h1>
          <p className="text-[13px]" style={{ color: "var(--text3)" }}>
            {total} total · {verified} verified
          </p>
        </div>
        <a
          href="/api/emails/export"
          className="rounded-lg border px-[18px] py-2.5 text-[13px] font-semibold transition-colors hover:border-[var(--text3)]"
          style={{ borderColor: "var(--border)", color: "var(--text2)" }}
        >
          📥 Export CSV
        </a>
      </div>

      {total === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-16 text-center" style={{ borderColor: "var(--border)" }}>
          <div className="mb-3 text-4xl">📧</div>
          <h3 className="mb-1 text-lg font-bold">No emails collected yet</h3>
          <p className="text-sm" style={{ color: "var(--text3)" }}>
            Enable email collection in Settings to start collecting visitor emails
          </p>
        </div>
      ) : (
        <div className="rounded-xl border" style={{ borderColor: "var(--border)" }}>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: "var(--bg2)" }}>
                <th className="text-left px-4 py-3 font-semibold" style={{ color: "var(--text3)" }}>Email</th>
                <th className="text-left px-4 py-3 font-semibold" style={{ color: "var(--text3)" }}>Status</th>
                <th className="text-left px-4 py-3 font-semibold" style={{ color: "var(--text3)" }}>Collected</th>
              </tr>
            </thead>
            <tbody>
              {emails!.map(email => (
                <tr key={email.id} className="border-t" style={{ borderColor: "var(--border)" }}>
                  <td className="px-4 py-3 font-mono text-xs">{email.email}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${email.verified ? "" : ""}`}
                      style={{ background: email.verified ? "rgba(34,197,94,0.15)" : "rgba(251,191,36,0.15)", color: email.verified ? "var(--green)" : "#fbbf24" }}>
                      {email.verified ? "✓ Verified" : "Pending"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs" style={{ color: "var(--text3)" }}>
                    {new Date(email.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
```

**Step 4: Add Emails to admin sidebar**

Find the sidebar navigation items array and add:
```tsx
{ name: "Emails", href: "/admin/emails", icon: "📧" },
```

---

## Task 3: Fix Broken Tests

**Files:**
- Modify: `__tests__/rls-isolation.test.ts`

**Step 1: Read the broken test file**

Read `__tests__/rls-isolation.test.ts` to understand the mocking issues.

**Step 2: Fix MockQueryBuilder**

The issue is that the mock returns functions where the type system expects callable chains. Change the mock approach to use `vi.fn()` returning objects with callable methods:

```ts
const createMockQueryBuilder = () => {
  const mock = {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    neq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    then: vi.fn((resolve) => resolve({ data: null, error: null })),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
  };
  return mock;
};
```

Also wrap chainable methods to return MockQueryBuilder type. Replace `mockReturnThis()` with a function that returns the mock itself.

**Step 3: Run tests**

Run: `cd C:\Users\asus\Desktop\linkforge ; npx vitest run __tests__/rls-isolation.test.ts`
Expected: Tests pass or at least compile

---

## Task 4: Link Unfurling Preview

**Files:**
- Create: `app/api/unfurl/route.ts`
- Modify: `components/admin/AddLinkForm.tsx`

**Step 1: Create unfurl API route**

Create `app/api/unfurl/route.ts`:

```ts
import { NextRequest, NextResponse } from "next/server";
import { validateUrlForSsrf } from "@/lib/security";

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();
    if (!url || !validateUrlForSsrf(url)) {
      return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
    }

    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; LinkForge/1.0)" },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) return NextResponse.json({ error: "Could not fetch" }, { status: 400 });

    const html = await res.text();
    const safeHtml = html.slice(0, 200_000);

    const titleMatch = safeHtml.match(/<title[^>]*>([^<]+)<\/title>/i)
      || safeHtml.match(/<meta[^>]*property="og:title"[^>]*content="([^"]+)"/i);
    const descMatch = safeHtml.match(/<meta[^>]*name="description"[^>]*content="([^"]+)"/i)
      || safeHtml.match(/<meta[^>]*property="og:description"[^>]*content="([^"]+)"/i);
    const imageMatch = safeHtml.match(/<meta[^>]*property="og:image"[^>]*content="([^"]+)"/i);

    return NextResponse.json({
      title: titleMatch ? titleMatch[1].trim() : null,
      description: descMatch ? descMatch[1].trim() : null,
      image: imageMatch ? imageMatch[1].trim() : null,
    });
  } catch {
    return NextResponse.json({ error: "Failed to unfurl" }, { status: 500 });
  }
}
```

**Step 2: Modify AddLinkForm to show unfurled preview**

Add state for unfurl data and a debounced unfurl fetch on URL change. Import useEffect, useRef. After URL input changes (with 800ms debounce), call `/api/unfurl`. Show title, description, and image in a preview card above the form.

---

## Task 5: Admin Keyboard Shortcuts

**Files:**
- Create: `contexts/KeyboardShortcutsContext.tsx`
- Modify: `app/admin/layout.tsx`

**Step 1: Create KeyboardShortcutsContext**

```tsx
"use client";

import { createContext, useContext, useEffect, ReactNode } from "react";
import { useRouter } from "next/navigation";

interface Shortcut {
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  handler: () => void;
  description: string;
}

interface Props {
  children: ReactNode;
  onNewLink?: () => void;
  onEditSelected?: () => void;
  onSearchFocus?: () => void;
}

export function KeyboardShortcutsProvider({ children, onNewLink, onEditSelected, onSearchFocus }: Props) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "?" && e.shiftKey) {
        e.preventDefault();
        // Toggle shortcuts modal
      }
      if (e.key === "n" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        onNewLink?.();
      }
      if (e.key === "e" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        onEditSelected?.();
      }
      if (e.key === "/" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        onSearchFocus?.();
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onNewLink, onEditSelected, onSearchFocus]);

  return <>{children}</>;
}
```

**Step 2: Wrap admin layout with provider**

Import and wrap the admin layout content with `KeyboardShortcutsProvider`. Pass the handler functions as props.

---

## Task 6: Custom OG Image Upload

**Files:**
- Modify: `components/admin/AppearanceEditor.tsx`

**Step 1: Add OG image upload to AppearanceEditor**

Add file input for OG image in the appearance editor. On file select, upload to Supabase storage `og-images/{profileId}/og.png`. Save the public URL to the profile.

---

## Task 7: Data Retention Policy

**Files:**
- Create: `supabase/migrations/011_data_retention.sql`
- Modify: `app/api/cron/cleanup/route.ts`

**Step 1: Create retention migration**

```sql
-- Add retention_days column to profiles
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS retention_days INTEGER DEFAULT 365;

-- Create function to purge old analytics
CREATE OR REPLACE FUNCTION purge_old_analytics(profile_id UUID, retention_days INTEGER)
RETURNS void AS $$
BEGIN
  DELETE FROM analytics_events
  WHERE profile_id = purge_old_analytics.profile_id
  AND created_at < NOW() - (purge_old_analytics.retention_days || ' days')::INTERVAL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

**Step 2: Update cleanup cron to respect retention**

Modify `app/api/cron/cleanup/route.ts` to fetch each profile's retention_days and call purge_old_analytics before deleting old webhook jobs.

---

## Task 8: PWA Manifest

**Files:**
- Create: `public/manifest.json`
- Modify: `app/layout.tsx`
- Create: `public/sw.js`

**Step 1: Create manifest.json**

```json
{
  "name": "LinkForge",
  "short_name": "LinkForge",
  "description": "Your self-hosted link-in-bio page",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#09090b",
  "theme_color": "#a78bfa",
  "icons": [
    { "src": "/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

**Step 2: Add PWA meta tags to layout**

Add to `app/layout.tsx`:
```tsx
<link rel="manifest" href="/manifest.json" />
<meta name="theme-color" content="#a78bfa" />
```

**Step 3: Register service worker in layout**

Add to `app/layout.tsx` client effect:
```tsx
useEffect(() => {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js");
  }
}, []);
```
