"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import type { Profile, CollectedEmail } from "@/lib/types";
import { validateGAId, validateFBPixelId } from "@/lib/sanitize";
import { ALLOWED_IMAGE_EXTENSIONS, MAX_UPLOAD_SIZE } from "@/lib/constants";
import { QRCode } from "@/components/admin/QRCode";
import { Toggle } from "@/components/ui/Toggle";
import { Card } from "@/components/ui/Card";

interface Props {
  profile: Profile;
  collectedEmails: CollectedEmail[];
}

export function SettingsEditor({ profile: initialProfile, collectedEmails }: Props) {
  const [profile, setProfile] = useState(initialProfile);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [securityMessage, setSecurityMessage] = useState<string | null>(null);
  const [securityError, setSecurityError] = useState<string | null>(null);
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [runningAction, setRunningAction] = useState<"analytics" | "emails" | "delete" | null>(null);
  const router = useRouter();
  const supabase = createClient();

  const save = async (updates: Partial<Profile>) => {
    setSaving(true);
    setProfile({ ...profile, ...updates } as Profile);
    await supabase.from("profiles").update(updates).eq("id", profile.id);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    router.refresh();
  };

  const handleDeleteAccount = async () => {
    if (!confirm("Are you sure? This will delete ALL your data permanently.")) return;
    if (!confirm("Really? This cannot be undone.")) return;

    try {
      setRunningAction("delete");
      const res = await fetch("/api/delete-account", { method: "POST" });
      if (!res.ok) {
        const data = await res.json();
        alert(data.error || "Failed to delete account. Please try again.");
        setRunningAction(null);
        return;
      }
      await supabase.auth.signOut();
      router.push("/setup");
      router.refresh();
    } catch {
      alert("Failed to delete account. Please try again.");
      setRunningAction(null);
    }
  };

  const handleExport = async (kind: "analytics" | "emails") => {
    setRunningAction(kind);
    try {
      const route = kind === "analytics" ? "/api/export" : "/api/export-emails";
      const res = await fetch(route);
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        alert(data?.error || "Export failed");
        return;
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      const disposition = res.headers.get("content-disposition");
      const fallbackName = kind === "analytics" ? "linkforge-analytics.csv" : "linkforge-emails.csv";
      const filename = disposition?.match(/filename=([^;]+)/)?.[1]?.replace(/"/g, "") || fallbackName;

      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      alert("Export failed");
    } finally {
      setRunningAction(null);
    }
  };

  const handlePasswordUpdate = async () => {
    setSecurityMessage(null);
    setSecurityError(null);

    if (password.length < 8) {
      setSecurityError("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setSecurityError("Passwords do not match.");
      return;
    }

    setUpdatingPassword(true);
    const { error } = await supabase.auth.updateUser({ password });
    setUpdatingPassword(false);

    if (error) {
      setSecurityError(error.message);
      return;
    }

    setPassword("");
    setConfirmPassword("");
    setSecurityMessage("Password updated.");
  };

  return (
    <>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="mb-1 text-2xl font-bold tracking-tight">Settings</h1>
          <p className="text-[13px]" style={{ color: "var(--text3)" }}>
            Configure your LinkForge instance
          </p>
        </div>
        {saving ? (
          <span className="text-sm font-medium" style={{ color: "var(--text3)" }}>
            Saving...
          </span>
        ) : saved ? (
          <span className="text-sm font-medium" style={{ color: "var(--green)" }}>
            ✓ Saved
          </span>
        ) : null}
      </div>

      {/* Quick Actions */}
      <Card title="Quick Actions">
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            onClick={() => handleExport("analytics")}
            disabled={runningAction !== null}
            className="rounded-xl border px-4 py-4 text-left transition-colors disabled:opacity-60"
            style={{ borderColor: "var(--border)", background: "var(--bg)" }}
          >
            <div className="text-sm font-semibold">Export analytics</div>
            <div className="mt-1 text-xs" style={{ color: "var(--text3)" }}>
              Download all tracked events as CSV.
            </div>
            <div className="mt-3 text-xs font-semibold" style={{ color: "var(--accent)" }}>
              {runningAction === "analytics" ? "Preparing..." : "Download CSV"}
            </div>
          </button>

          <button
            onClick={() => handleExport("emails")}
            disabled={runningAction !== null}
            className="rounded-xl border px-4 py-4 text-left transition-colors disabled:opacity-60"
            style={{ borderColor: "var(--border)", background: "var(--bg)" }}
          >
            <div className="text-sm font-semibold">Export email list</div>
            <div className="mt-1 text-xs" style={{ color: "var(--text3)" }}>
              Download collected signups as CSV.
            </div>
            <div className="mt-3 text-xs font-semibold" style={{ color: "var(--accent)" }}>
              {runningAction === "emails" ? "Preparing..." : "Download CSV"}
            </div>
          </button>
        </div>
      </Card>

      {/* Custom Domain */}
      <Card title="Custom Domain">
        <p className="mb-3 text-[13px]" style={{ color: "var(--text3)" }}>
          To use a custom domain, add it in your Vercel project settings under{" "}
          <strong>Settings &rarr; Domains</strong>, then update your DNS records as instructed.
        </p>
        <a
          href="https://vercel.com/docs/concepts/projects/domains"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs transition-colors hover:border-[var(--accent)]"
          style={{ borderColor: "var(--border)", color: "var(--text2)" }}
        >
          Open Vercel Domain Settings &rarr;
        </a>
      </Card>

      {/* QR Code */}
      <Card title="QR Code">
        <p className="mb-4 text-[13px]" style={{ color: "var(--text3)" }}>
          Share your page with a scannable QR code
        </p>
        <QRCode url={typeof window !== "undefined" ? window.location.origin : "https://your-domain.com"} />
      </Card>

      {/* SEO */}
      <Card title="SEO & Meta">
        <div className="mb-4 last:mb-0">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
            Page Title
          </label>
          <input
            value={profile.seo_title || ""}
            onChange={(e) => setProfile({ ...profile, seo_title: e.target.value })}
            onBlur={() => save({ seo_title: profile.seo_title })}
            className="w-full rounded-lg border px-3 py-2.5 text-sm"
            style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
            placeholder="Your Name — Creator"
          />
        </div>
        <div className="mb-4 last:mb-0">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
            Meta Description
          </label>
          <textarea
            value={profile.seo_description || ""}
            onChange={(e) => setProfile({ ...profile, seo_description: e.target.value })}
            onBlur={() => save({ seo_description: profile.seo_description })}
            className="w-full rounded-lg border px-3 py-2.5 text-sm"
            style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
            rows={2}
            placeholder="A short description of your page"
          />
        </div>
        <div className="mb-4 last:mb-0">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
            OG Image
          </label>
          <label className="cursor-pointer rounded-lg border px-3.5 py-2 text-xs" style={{ borderColor: "var(--border)", color: "var(--text2)" }}>
            Upload OG Image
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (file.size > MAX_UPLOAD_SIZE) { alert("Max file size is 5MB"); return; }
                if (!file.type.startsWith("image/")) { alert("Only image files allowed"); return; }
                const ext = file.name.split(".").pop()?.toLowerCase();
                if (!ext || !ALLOWED_IMAGE_EXTENSIONS.includes(ext)) { alert("Unsupported format"); return; }
                const path = `og/${profile.id}.${ext}`;
                await supabase.storage.from("avatars").upload(path, file, { upsert: true });
                const { data } = supabase.storage.from("avatars").getPublicUrl(path);
                save({ og_image_url: data.publicUrl });
              }}
            />
          </label>
          {profile.og_image_url && (
            <span className="ml-2 text-xs" style={{ color: "var(--green)" }}>✓ Uploaded</span>
          )}
        </div>
      </Card>

      {/* Integrations */}
      <Card title="Integrations">
        <div className="mb-4 last:mb-0">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
            Google Analytics ID
          </label>
          <input
            value={profile.ga_tracking_id || ""}
            onChange={(e) => setProfile({ ...profile, ga_tracking_id: e.target.value })}
            onBlur={() => {
              const valid = validateGAId(profile.ga_tracking_id);
              save({ ga_tracking_id: valid });
            }}
            className="w-full rounded-lg border px-3 py-2.5 text-sm"
            style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
            placeholder="G-XXXXXXXXXX"
          />
        </div>
        <div className="mb-4 last:mb-0">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
            Facebook Pixel ID
          </label>
          <input
            value={profile.fb_pixel_id || ""}
            onChange={(e) => setProfile({ ...profile, fb_pixel_id: e.target.value })}
            onBlur={() => {
              const valid = validateFBPixelId(profile.fb_pixel_id);
              save({ fb_pixel_id: valid });
            }}
            className="w-full rounded-lg border px-3 py-2.5 text-sm"
            style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
            placeholder="123456789"
          />
        </div>
        <div className="mb-4 last:mb-0">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
            Webhook URL
          </label>
          <input
            value={profile.webhook_url || ""}
            onChange={(e) => setProfile({ ...profile, webhook_url: e.target.value })}
            onBlur={() => save({ webhook_url: profile.webhook_url })}
            className="w-full rounded-lg border px-3 py-2.5 text-sm"
            style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
            placeholder="https://hooks.zapier.com/..."
          />
        </div>
      </Card>

      {/* Security */}
      <Card title="Security">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
              New Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border px-3 py-2.5 text-sm"
              style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
              placeholder="At least 8 characters"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
              Confirm Password
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-lg border px-3 py-2.5 text-sm"
              style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
              placeholder="Repeat password"
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            onClick={handlePasswordUpdate}
            disabled={updatingPassword}
            className="rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            style={{ background: "linear-gradient(135deg, var(--accent), #ec4899)" }}
          >
            {updatingPassword ? "Updating..." : "Update Password"}
          </button>
          {securityMessage && <span className="text-xs font-semibold" style={{ color: "var(--green)" }}>{securityMessage}</span>}
          {securityError && <span className="text-xs font-semibold" style={{ color: "var(--red)" }}>{securityError}</span>}
        </div>
      </Card>

      {/* Toggles */}
      <Card title="Options">
        <div className="flex items-center justify-between py-2">
          <div>
            <div className="text-sm font-medium">Show &quot;Powered by LinkForge&quot;</div>
            <div className="text-xs" style={{ color: "var(--text3)" }}>Display branding on public page</div>
          </div>
          <Toggle checked={profile.show_branding} onChange={(v) => save({ show_branding: v })} />
        </div>
        <div className="flex items-center justify-between border-t py-2" style={{ borderColor: "var(--border)" }}>
          <div>
            <div className="text-sm font-medium">Email Collection</div>
            <div className="text-xs" style={{ color: "var(--text3)" }}>Show email signup on public page</div>
          </div>
          <Toggle checked={profile.collect_emails} onChange={(v) => save({ collect_emails: v })} />
        </div>
      </Card>

      {/* Collected Emails */}
      {collectedEmails.length > 0 && (
        <Card title={`Collected Emails (${collectedEmails.length})`}>
          <div className="max-h-40 overflow-y-auto">
            {collectedEmails.map((e) => (
              <div key={e.id} className="flex items-center justify-between border-b py-1.5 last:border-0" style={{ borderColor: "var(--border)" }}>
                <span className="text-sm">{e.email}</span>
                <span className="text-[10px]" style={{ color: "var(--text3)" }}>
                  {new Date(e.created_at).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Danger */}
      <Card title="Danger Zone" danger>
        <p className="mb-3 text-[13px]" style={{ color: "var(--text3)" }}>
          Delete your account and all associated data. This action is irreversible.
        </p>
        <button
          onClick={handleDeleteAccount}
          disabled={runningAction !== null}
          className="rounded-lg border px-3.5 py-2 text-xs"
          style={{ borderColor: "var(--red)", color: "var(--red)" }}
        >
          {runningAction === "delete" ? "Deleting..." : "Delete Account"}
        </button>
      </Card>
    </>
  );
}
