"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { SmartOrderingStats } from "@/components/admin/SmartOrderingStats";
import type { Profile, CollectedEmail } from "@/lib/types";
import { validateGAId, validateFBPixelId } from "@/lib/sanitize";
import { ALLOWED_IMAGE_EXTENSIONS, MAX_UPLOAD_SIZE } from "@/lib/constants";
import { QRCode } from "@/components/admin/QRCode";
import { Toggle } from "@/components/ui/Toggle";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";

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
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setProfile(initialProfile);
      alert(data?.error || "Failed to save");
      setSaving(false);
      return;
    }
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
      const route = kind === "analytics" ? "/api/export" : "/api/emails/export";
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
    <div className="space-y-6 pb-20">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Settings</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Configure your LinkForge instance
          </p>
        </div>
        {saving ? (
          <span className="text-sm font-medium text-muted-foreground">
            Saving...
          </span>
        ) : saved ? (
          <span className="text-sm font-medium text-green-500">
            ✓ Saved
          </span>
        ) : null}
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              onClick={() => handleExport("analytics")}
              disabled={runningAction !== null}
              className="rounded-xl border border-border bg-background px-4 py-4 text-left transition-colors hover:bg-muted/50 disabled:opacity-60"
            >
              <div className="text-sm font-semibold text-foreground">Export analytics</div>
              <div className="mt-1 text-xs text-muted-foreground">
                Download all tracked events as CSV.
              </div>
              <div className="mt-3 text-xs font-semibold text-primary">
                {runningAction === "analytics" ? "Preparing..." : "Download CSV"}
              </div>
            </button>

            <button
              onClick={() => handleExport("emails")}
              disabled={runningAction !== null}
              className="rounded-xl border border-border bg-background px-4 py-4 text-left transition-colors hover:bg-muted/50 disabled:opacity-60"
            >
              <div className="text-sm font-semibold text-foreground">Export email list</div>
              <div className="mt-1 text-xs text-muted-foreground">
                Download collected signups as CSV.
              </div>
              <div className="mt-3 text-xs font-semibold text-primary">
                {runningAction === "emails" ? "Preparing..." : "Download CSV"}
              </div>
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Custom Domain */}
      <Card>
        <CardHeader>
          <CardTitle>Custom Domain</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-3 text-[13px] text-muted-foreground">
            To use a custom domain, add it in your Vercel project settings under{" "}
            <strong className="text-foreground">Settings &rarr; Domains</strong>, then update your DNS records as instructed.
          </p>
          <a
            href="https://vercel.com/docs/concepts/projects/domains"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3.5 py-2 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
          >
            Open Vercel Domain Settings &rarr;
          </a>
        </CardContent>
      </Card>

      {/* QR Code */}
      <Card>
        <CardHeader>
          <CardTitle>QR Code</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-4 text-[13px] text-muted-foreground">
            Share your page with a scannable QR code
          </p>
          <QRCode url={typeof window !== "undefined" ? window.location.origin : "https://your-domain.com"} />
        </CardContent>
      </Card>

      {/* SEO */}
      <Card>
        <CardHeader>
          <CardTitle>SEO & Meta</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Page Title
            </label>
            <input
              value={profile.seo_title || ""}
              onChange={(e) => setProfile({ ...profile, seo_title: e.target.value })}
              onBlur={() => save({ seo_title: profile.seo_title })}
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="Your Name — Creator"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Meta Description
            </label>
            <textarea
              value={profile.seo_description || ""}
              onChange={(e) => setProfile({ ...profile, seo_description: e.target.value })}
              onBlur={() => save({ seo_description: profile.seo_description })}
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              rows={2}
              placeholder="A short description of your page"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              OG Image
            </label>
            <div className="flex items-center gap-3">
              <label className="cursor-pointer rounded-lg border border-border bg-background px-3.5 py-2 text-xs text-muted-foreground transition-colors hover:bg-muted/50">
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
                <span className="text-xs font-medium text-green-500">✓ Uploaded</span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Integrations */}
      <Card>
        <CardHeader>
          <CardTitle>Integrations</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Google Analytics ID
            </label>
            <input
              value={profile.ga_tracking_id || ""}
              onChange={(e) => setProfile({ ...profile, ga_tracking_id: e.target.value })}
              onBlur={() => {
                const valid = validateGAId(profile.ga_tracking_id);
                save({ ga_tracking_id: valid });
              }}
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="G-XXXXXXXXXX"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Facebook Pixel ID
            </label>
            <input
              value={profile.fb_pixel_id || ""}
              onChange={(e) => setProfile({ ...profile, fb_pixel_id: e.target.value })}
              onBlur={() => {
                const valid = validateFBPixelId(profile.fb_pixel_id);
                save({ fb_pixel_id: valid });
              }}
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="123456789"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Webhook URL
            </label>
            <input
              value={profile.webhook_url || ""}
              onChange={(e) => setProfile({ ...profile, webhook_url: e.target.value })}
              onBlur={() => save({ webhook_url: profile.webhook_url })}
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="https://hooks.zapier.com/..."
            />
          </div>
        </CardContent>
      </Card>

      {/* Security */}
      <Card>
        <CardHeader>
          <CardTitle>Security</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                New Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="At least 8 characters"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Confirm Password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="Repeat password"
              />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              onClick={handlePasswordUpdate}
              disabled={updatingPassword}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
            >
              {updatingPassword ? "Updating..." : "Update Password"}
            </button>
            {securityMessage && <span className="text-xs font-semibold text-green-500">{securityMessage}</span>}
            {securityError && <span className="text-xs font-semibold text-destructive">{securityError}</span>}
          </div>
        </CardContent>
      </Card>

      {/* Toggles */}
      <Card>
        <CardHeader>
          <CardTitle>Options</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between pb-2">
            <div>
              <div className="text-sm font-medium text-foreground">Show &quot;Powered by LinkForge&quot;</div>
              <div className="text-xs text-muted-foreground">Display branding on public page</div>
            </div>
            <Toggle checked={profile.show_branding} onChange={(v) => save({ show_branding: v })} />
          </div>
          <div className="flex items-center justify-between border-t border-border pb-2 pt-4">
            <div>
              <div className="text-sm font-medium text-foreground">Email Collection</div>
              <div className="text-xs text-muted-foreground">Show email signup on public page</div>
            </div>
            <Toggle checked={profile.collect_emails} onChange={(v) => save({ collect_emails: v })} />
          </div>
          <div className="flex items-center justify-between border-t border-border pb-2 pt-4">
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                Smart Ordering
                <span className="rounded-full bg-primary/20 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-primary">
                  AI
                </span>
              </div>
              <div className="text-xs text-muted-foreground">Auto-reorder links to maximize clicks per visitor segment</div>
            </div>
            <Toggle checked={profile.smart_ordering_enabled ?? false} onChange={(v) => save({ smart_ordering_enabled: v })} />
          </div>
          <div className="flex items-center justify-between border-t border-border pt-4">
            <div>
              <div className="text-sm font-medium text-foreground">Data Retention</div>
              <div className="text-xs text-muted-foreground">Delete analytics older than set period</div>
            </div>
            <select
              value={profile.retention_days}
              onChange={(e) => save({ retention_days: parseInt(e.target.value) })}
              className="rounded-lg border border-input bg-background px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {[30, 60, 90, 180, 365, 730, 1095, 1825, 3650].map((d) => (
                <option key={d} value={d}>
                  {d < 365 ? `${d} days` : `${Math.round(d / 365)} year${d > 365 ? "s" : ""}`}
                </option>
              ))}
            </select>
          </div>
          {(profile.smart_ordering_enabled ?? false) && (
            <div className="mt-4 border-t border-border pt-4">
              <SmartOrderingStats profileId={profile.id} />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Collected Emails */}
      {collectedEmails.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{`Collected Emails (${collectedEmails.length})`}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="max-h-40 overflow-y-auto pr-2">
              {collectedEmails.map((e) => (
                <div key={e.id} className="flex items-center justify-between border-b border-border py-2.5 last:border-0">
                  <span className="text-sm text-foreground">{e.email}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {new Date(e.created_at).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Danger */}
      <Card className="border-destructive/50 bg-destructive/5">
        <CardHeader>
          <CardTitle className="text-destructive">Danger Zone</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-4 text-[13px] text-muted-foreground">
            Delete your account and all associated data. This action is irreversible.
          </p>
          <button
            onClick={handleDeleteAccount}
            disabled={runningAction !== null}
            className="rounded-lg border border-destructive bg-destructive/10 px-4 py-2 text-sm font-semibold text-destructive transition-colors hover:bg-destructive hover:text-destructive-foreground disabled:opacity-60"
          >
            {runningAction === "delete" ? "Deleting..." : "Delete Account"}
          </button>
        </CardContent>
      </Card>
    </div>
  );
}
