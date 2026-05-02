"use client";

import { useState, useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { getFontStack } from "@/lib/fonts";
import { THEMES, getTheme } from "@/lib/themes";
import { HexColorPicker } from "react-colorful";
import { PhonePreview } from "@/components/PhonePreview";
import type { Link, Profile, SocialLink } from "@/lib/types";
import { FONT_OPTIONS } from "@/lib/types";
import { ALLOWED_IMAGE_EXTENSIONS, MAX_UPLOAD_SIZE } from "@/lib/constants";

interface Props {
  profile: Profile;
  links: Link[];
  socialLinks: SocialLink[];
}

export function AppearanceEditor({ profile: initialProfile, links, socialLinks }: Props) {
  const [profile, setProfile] = useState(initialProfile);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const colorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const router = useRouter();
  const supabase = createClient();

  const save = async (updates: Partial<Profile>) => {
    setSaving(true);
    const merged = { ...profile, ...updates };
    setProfile(merged as Profile);
    
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    
    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: "Failed to save" }));
      alert(data.error || "Failed to save");
      setProfile(initialProfile);
    }
    
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    router.refresh();
  };

  const debouncedColorSave = (field: "custom_accent" | "custom_bg", value: string | null) => {
    if (colorTimerRef.current) clearTimeout(colorTimerRef.current);
    colorTimerRef.current = setTimeout(() => {
      save({ [field]: value });
    }, 500);
  };

  useEffect(() => {
    return () => {
      if (colorTimerRef.current) clearTimeout(colorTimerRef.current);
    };
  }, []);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div>
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h1 className="mb-1 text-2xl font-bold tracking-tight">Appearance</h1>
            <p className="text-[13px]" style={{ color: "var(--text3)" }}>
              Customize your page theme and style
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

        {/* Theme Selector */}
        <div className="mb-4 rounded-xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
          <h3 className="mb-3.5 text-[15px] font-semibold">Theme</h3>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {THEMES.map((t) => (
              <div
                key={t.id}
                onClick={() => save({ theme: t.id })}
                className="cursor-pointer overflow-hidden rounded-xl border-2 transition-all hover:-translate-y-0.5"
                style={{
                  borderColor: profile.theme === t.id ? "var(--accent)" : "transparent",
                  boxShadow: profile.theme === t.id ? "0 0 0 2px rgba(167,139,250,0.3)" : "none",
                }}
              >
                <div className="flex h-20 items-center justify-center" style={{ background: t.bg }}>
                  <div
                    className="h-6 w-6 rounded-full border-2"
                    style={{ background: t.accent, borderColor: "rgba(255,255,255,0.3)" }}
                  />
                </div>
                <div className="py-2 text-center text-xs font-medium" style={{ background: "var(--bg3)", color: "var(--text2)" }}>
                  {t.name}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Profile Editor */}
        <div className="mb-4 rounded-xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
        <h3 className="mb-3.5 text-[15px] font-semibold">Profile</h3>
        <div className="mb-4">
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
              Display Name
            </label>
            <span className="text-[10px]" style={{ color: "var(--text3)" }}>
              {profile.display_name.length} / 75
            </span>
          </div>
          <input
            value={profile.display_name}
            onChange={(e) => setProfile({ ...profile, display_name: e.target.value.slice(0, 75) })}
            onBlur={() => save({ display_name: profile.display_name })}
            maxLength={75}
            className="w-full rounded-lg border px-3 py-2.5 text-sm"
            style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
          />
        </div>
        <div className="mb-4">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
            Bio
          </label>
          <textarea
            value={profile.bio || ""}
            onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
            onBlur={() => save({ bio: profile.bio })}
            className="w-full rounded-lg border px-3 py-2.5 text-sm"
            style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
            rows={2}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
            Avatar
          </label>
          <div className="flex items-center gap-3">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold"
              style={{
                background: profile.avatar_url
                  ? `url(${profile.avatar_url}) center/cover`
                  : "linear-gradient(135deg, var(--accent), #ec4899)",
              }}
            >
              {!profile.avatar_url && profile.display_name.charAt(0).toUpperCase()}
            </div>
            <label className="cursor-pointer rounded-lg border px-3.5 py-2 text-xs" style={{ borderColor: "var(--border)", color: "var(--text2)" }}>
              Upload Image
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
                  if (!ext || !ALLOWED_IMAGE_EXTENSIONS.includes(ext)) { alert("Unsupported image format"); return; }
                  const path = `avatars/${profile.id}.${ext}`;
                  const { error } = await supabase.storage
                    .from("avatars")
                    .upload(path, file, { upsert: true });
                  if (!error) {
                    const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
                    save({ avatar_url: urlData.publicUrl });
                  }
                }}
              />
            </label>
          </div>
        </div>
        </div>

        {/* Button Style */}
        <div className="mb-4 rounded-xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
        <h3 className="mb-3.5 text-[15px] font-semibold">Button Style</h3>
        <div className="flex flex-wrap gap-2.5">
          {(["rounded", "pill", "square", "outline"] as const).map((style) => (
            <button
              key={style}
              onClick={() => save({ button_style: style })}
              className="rounded-lg border px-3.5 py-2 text-xs font-medium capitalize transition-colors"
              style={{
                borderColor: profile.button_style === style ? "var(--accent)" : "var(--border)",
                color: profile.button_style === style ? "var(--accent)" : "var(--text2)",
              }}
            >
              {style}
            </button>
          ))}
        </div>
        </div>

        {/* Custom CSS */}
        <div className="mb-4 rounded-xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
        <h3 className="mb-3.5 text-[15px] font-semibold">Custom CSS</h3>
        <div className="mb-2 rounded-lg px-3 py-2 text-[11px] leading-relaxed" style={{ background: "var(--accent)10", color: "var(--accent)" }}>
          Custom CSS is sanitized for safety. Only layout, typography, and color properties are allowed.
          JavaScript, external URLs, and positioning overrides are blocked.
        </div>
        <div className="mb-1.5 flex items-center justify-end">
          <span className="text-[10px]" style={{ color: "var(--text3)" }}>
            {(profile.custom_css || "").length.toLocaleString()} / 5,000
          </span>
        </div>
        <textarea
          value={profile.custom_css || ""}
          onChange={(e) => setProfile({ ...profile, custom_css: e.target.value.slice(0, 5000) })}
          onBlur={() => save({ custom_css: profile.custom_css })}
          maxLength={5000}
          className="w-full rounded-lg border px-3 py-2.5 font-mono text-xs"
          style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
          rows={4}
          placeholder="/* Add custom styles here */"
        />
        </div>

        {/* Font Selector */}
        <div className="mb-4 rounded-xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
        <h3 className="mb-3.5 text-[15px] font-semibold">Font</h3>
        <p className="mb-3 text-xs" style={{ color: "var(--text3)" }}>
          The selected font applies to your public page and the phone preview.
        </p>
        <div className="flex flex-wrap gap-2.5">
          {FONT_OPTIONS.map((font) => (
            <button
              key={font.id}
              onClick={() => save({ font: font.id })}
              className="min-w-[140px] rounded-lg border px-3.5 py-3 text-left transition-colors"
              style={{
                borderColor: profile.font === font.id ? "var(--accent)" : "var(--border)",
                color: profile.font === font.id ? "var(--accent)" : "var(--text2)",
                fontFamily: getFontStack(font.id),
              }}
            >
              <div className="text-sm font-semibold">{font.label}</div>
              <div className="mt-1 text-[11px] opacity-70">Aa 123 Creator Studio</div>
            </button>
          ))}
        </div>
        </div>

        {/* Custom Colors */}
        <div className="rounded-xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
        <h3 className="mb-3.5 text-[15px] font-semibold">Custom Colors</h3>
        <div className="grid grid-cols-2 gap-4">
          {/* Accent Color */}
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
              Accent Color
            </label>
            <HexColorPicker
              color={profile.custom_accent || getTheme(profile.theme).accent}
              onChange={(color) => {
                setProfile({ ...profile, custom_accent: color });
                debouncedColorSave("custom_accent", color);
              }}
              style={{ width: "100%", height: 120 }}
            />
            <div className="mt-2 flex gap-2">
              <input
                value={profile.custom_accent || getTheme(profile.theme).accent}
                onChange={(e) => {
                  setProfile({ ...profile, custom_accent: e.target.value });
                  debouncedColorSave("custom_accent", e.target.value);
                }}
                className="w-full rounded-lg border px-2 py-1.5 font-mono text-xs"
                style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
              />
              <button
                onClick={() => save({ custom_accent: null })}
                className="whitespace-nowrap rounded-lg border px-2 py-1.5 text-[10px]"
                style={{ borderColor: "var(--border)", color: "var(--text3)" }}
              >
                Reset
              </button>
            </div>
          </div>
          {/* Background */}
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
              Background
            </label>
            <HexColorPicker
              color={profile.custom_bg || getTheme(profile.theme).bg}
              onChange={(color) => {
                setProfile({ ...profile, custom_bg: color });
                debouncedColorSave("custom_bg", color);
              }}
              style={{ width: "100%", height: 120 }}
            />
            <div className="mt-2 flex gap-2">
              <input
                value={profile.custom_bg || getTheme(profile.theme).bg}
                onChange={(e) => {
                  setProfile({ ...profile, custom_bg: e.target.value });
                  debouncedColorSave("custom_bg", e.target.value);
                }}
                className="w-full rounded-lg border px-2 py-1.5 font-mono text-xs"
                style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
              />
              <button
                onClick={() => save({ custom_bg: null })}
                className="whitespace-nowrap rounded-lg border px-2 py-1.5 text-[10px]"
                style={{ borderColor: "var(--border)", color: "var(--text3)" }}
              >
                Reset
              </button>
            </div>
          </div>
        </div>
        </div>

        {/* OG Image */}
        <div className="mb-4 rounded-xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
          <h3 className="mb-3.5 text-[15px] font-semibold">Custom OG Image</h3>
          <p className="mb-3 text-xs" style={{ color: "var(--text3)" }}>
            This image appears when your link is shared on social media. Recommended size: 1200×630px.
          </p>
          <div className="mb-3">
            {profile.og_image_url ? (
              <div className="relative inline-block">
                <img
                  src={profile.og_image_url}
                  alt="Current OG Image"
                  className="h-auto w-full max-w-[280px] rounded-lg border"
                  style={{ borderColor: "var(--border)" }}
                />
              </div>
            ) : (
              <div
                className="flex h-32 w-full items-center justify-center rounded-lg border border-dashed"
                style={{ borderColor: "var(--border)" }}
              >
                <span className="text-sm" style={{ color: "var(--text3)" }}>
                  No custom OG image set
                </span>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2.5">
            <label className="cursor-pointer rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors hover:border-[var(--text3)]" style={{ borderColor: "var(--border)", color: "var(--text2)" }}>
              {profile.og_image_url ? "Replace Image" : "Upload Image"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > MAX_UPLOAD_SIZE) { alert("Max file size is 5MB"); return; }
                  if (!file.type.startsWith("image/")) { alert("Only image files allowed"); return; }
                  const ext = file.name.split(".").pop()?.toLowerCase();
                  if (!ext || !ALLOWED_IMAGE_EXTENSIONS.includes(ext)) { alert("Unsupported image format. Use jpg, png, or webp."); return; }
                  const path = `og-images/${profile.id}/og.png`;
                  const { error } = await supabase.storage
                    .from("og-images")
                    .upload(path, file, { upsert: true });
                  if (error) { alert("Failed to upload: " + error.message); return; }
                  const { data: urlData } = supabase.storage.from("og-images").getPublicUrl(path);
                  save({ og_image_url: urlData.publicUrl });
                }}
              />
            </label>
            {profile.og_image_url && (
              <button
                onClick={async () => {
                  const path = `og-images/${profile.id}/og.png`;
                  await supabase.storage.from("og-images").remove([path]);
                  save({ og_image_url: null });
                }}
                className="rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors hover:border-red-500"
                style={{ borderColor: "var(--border)", color: "var(--text2)" }}
              >
                Remove
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="hidden xl:block">
        <div className="sticky top-8 rounded-2xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
          <div className="mb-4">
            <h3 className="text-sm font-bold">Live Preview</h3>
            <p className="mt-1 text-xs" style={{ color: "var(--text3)" }}>
              Theme, colors, and button style update here instantly while you edit.
            </p>
          </div>
          <PhonePreview profile={profile} links={links} socialLinks={socialLinks} />
        </div>
      </div>
    </div>
  );
}
