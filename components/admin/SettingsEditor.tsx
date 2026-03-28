"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import type { Profile, CollectedEmail } from "@/lib/types";
import { validateGAId, validateFBPixelId } from "@/lib/sanitize";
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

    await supabase.from("analytics_events").delete().eq("profile_id", profile.id);
    await supabase.from("collected_emails").delete().eq("profile_id", profile.id);
    await supabase.from("social_links").delete().eq("profile_id", profile.id);
    await supabase.from("links").delete().eq("profile_id", profile.id);
    await supabase.from("profiles").delete().eq("id", profile.id);
    await supabase.auth.signOut();
    router.push("/setup");
    router.refresh();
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
        {saved && (
          <span className="text-sm font-medium" style={{ color: "var(--green)" }}>
            ✓ Saved
          </span>
        )}
      </div>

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
                const ext = file.name.split(".").pop();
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

      {/* Export */}
      <Card title="Data">
        <a
          href="/api/export"
          className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs"
          style={{ borderColor: "var(--border)", color: "var(--text2)" }}
        >
          📥 Export Analytics as CSV
        </a>
        <a
          href="/api/export-emails"
          className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs transition-colors hover:border-[var(--text3)]"
          style={{ borderColor: "var(--border)", color: "var(--text2)" }}
        >
          📧 Export Emails as CSV
        </a>
      </Card>

      {/* Danger */}
      <Card title="Danger Zone" danger>
        <p className="mb-3 text-[13px]" style={{ color: "var(--text3)" }}>
          Delete your account and all associated data. This action is irreversible.
        </p>
        <button
          onClick={handleDeleteAccount}
          className="rounded-lg border px-3.5 py-2 text-xs"
          style={{ borderColor: "var(--red)", color: "var(--red)" }}
        >
          Delete Account
        </button>
      </Card>
    </>
  );
}

