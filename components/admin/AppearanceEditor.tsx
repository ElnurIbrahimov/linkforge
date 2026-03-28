"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { THEMES, getTheme } from "@/lib/themes";
import { HexColorPicker } from "react-colorful";
import type { Profile } from "@/lib/types";
import { FONT_OPTIONS } from "@/lib/types";

interface Props {
  profile: Profile;
}

export function AppearanceEditor({ profile: initialProfile }: Props) {
  const [profile, setProfile] = useState(initialProfile);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  const save = async (updates: Partial<Profile>) => {
    setSaving(true);
    const merged = { ...profile, ...updates };
    setProfile(merged as Profile);
    await supabase.from("profiles").update(updates).eq("id", profile.id);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    router.refresh();
  };

  return (
    <>
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="mb-1 text-2xl font-bold tracking-tight">Appearance</h1>
          <p className="text-[13px]" style={{ color: "var(--text3)" }}>
            Customize your page theme and style
          </p>
        </div>
        {saved && (
          <span className="text-sm font-medium" style={{ color: "var(--green)" }}>
            ✓ Saved
          </span>
        )}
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
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
            Display Name
          </label>
          <input
            value={profile.display_name}
            onChange={(e) => setProfile({ ...profile, display_name: e.target.value })}
            onBlur={() => save({ display_name: profile.display_name })}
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
                  const ext = file.name.split(".").pop();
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
          {["rounded", "pill", "square", "outline"].map((style) => (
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
        <textarea
          value={profile.custom_css || ""}
          onChange={(e) => setProfile({ ...profile, custom_css: e.target.value })}
          onBlur={() => save({ custom_css: profile.custom_css })}
          className="w-full rounded-lg border px-3 py-2.5 font-mono text-xs"
          style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
          rows={4}
          placeholder="/* Add custom styles here */"
        />
      </div>

      {/* Font Selector */}
      <div className="mb-4 rounded-xl border p-5" style={{ background: "var(--bg2)", borderColor: "var(--border)" }}>
        <h3 className="mb-3.5 text-[15px] font-semibold">Font</h3>
        <div className="flex flex-wrap gap-2.5">
          {FONT_OPTIONS.map((font) => (
            <button
              key={font.id}
              onClick={() => save({ font: font.id })}
              className="rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors"
              style={{
                borderColor: profile.font === font.id ? "var(--accent)" : "var(--border)",
                color: profile.font === font.id ? "var(--accent)" : "var(--text2)",
              }}
            >
              {font.label}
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
              }}
              style={{ width: "100%", height: 120 }}
            />
            <div className="mt-2 flex gap-2">
              <input
                value={profile.custom_accent || getTheme(profile.theme).accent}
                onChange={(e) => setProfile({ ...profile, custom_accent: e.target.value })}
                onBlur={() => save({ custom_accent: profile.custom_accent })}
                className="w-full rounded-lg border px-2 py-1.5 font-mono text-xs"
                style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
              />
              <button
                onClick={() => save({ custom_accent: profile.custom_accent })}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-white"
                style={{ background: "var(--accent)" }}
              >
                Apply
              </button>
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
              }}
              style={{ width: "100%", height: 120 }}
            />
            <div className="mt-2 flex gap-2">
              <input
                value={profile.custom_bg || getTheme(profile.theme).bg}
                onChange={(e) => setProfile({ ...profile, custom_bg: e.target.value })}
                onBlur={() => save({ custom_bg: profile.custom_bg })}
                className="w-full rounded-lg border px-2 py-1.5 font-mono text-xs"
                style={{ background: "var(--bg)", borderColor: "var(--border)", color: "var(--text)" }}
              />
              <button
                onClick={() => save({ custom_bg: profile.custom_bg })}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-white"
                style={{ background: "var(--accent)" }}
              >
                Apply
              </button>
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
    </>
  );
}
