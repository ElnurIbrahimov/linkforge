"use client";

import { getTheme } from "@/lib/themes";
import { SOCIAL_PLATFORMS } from "@/lib/types";
import type { Link, SocialLink, Profile } from "@/lib/types";

interface Props {
  profile: Partial<Profile>;
  links: Link[];
  socialLinks?: SocialLink[];
  theme?: string;
}

export function PhonePreview({ profile, links, socialLinks = [], theme: themeId }: Props) {
  const theme = getTheme(themeId || profile.theme || "midnight");

  return (
    <div>
      <div
        className="text-center text-[11px] uppercase tracking-[1.5px] mb-3"
        style={{ color: "var(--text3)" }}
      >
        Live Preview
      </div>
      <div
        className="w-[272px] overflow-hidden rounded-[36px] p-2"
        style={{
          background: "#1a1a1a",
          boxShadow: "0 20px 60px rgba(0,0,0,0.5), inset 0 0 0 2px rgba(255,255,255,0.05)",
        }}
      >
        {/* Notch */}
        <div className="mx-auto h-6 w-[100px] rounded-b-[14px]" style={{ background: "#1a1a1a" }} />

        {/* Screen */}
        <div
          className="-mt-3 overflow-y-auto rounded-[28px]"
          style={{ background: theme.bg, color: theme.text, minHeight: 520 }}
        >
          <div className="flex flex-col items-center px-[18px] pb-5 pt-8">
            {/* Avatar */}
            <div
              className="mb-3 flex h-[72px] w-[72px] items-center justify-center rounded-full text-2xl font-bold"
              style={{
                border: `3px solid ${theme.accent}`,
                background: profile.avatar_url
                  ? `url(${profile.avatar_url}) center/cover`
                  : `linear-gradient(135deg, #a78bfa, #ec4899)`,
              }}
            >
              {!profile.avatar_url && (profile.display_name || "U").charAt(0).toUpperCase()}
            </div>

            <h3 className="mb-1 text-[17px] font-bold">{profile.display_name || "Your Name"}</h3>
            <p className="mb-3.5 text-center text-xs leading-relaxed" style={{ opacity: 0.7 }}>
              {profile.bio || "Your bio goes here"}
            </p>

            {/* Socials */}
            {socialLinks.length > 0 && (
              <div className="mb-[18px] flex gap-2">
                {socialLinks.map((s) => (
                  <span
                    key={s.id}
                    className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-sm"
                    style={{ background: theme.card, border: `1px solid ${theme.border}` }}
                  >
                    {SOCIAL_PLATFORMS.find((p) => p.id === s.platform)?.icon || "🔗"}
                  </span>
                ))}
              </div>
            )}

            {/* Links */}
            <div className="flex w-full flex-col gap-2">
              {links
                .filter((l) => l.enabled)
                .map((link) => (
                  <div
                    key={link.id}
                    className="flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-[13px] font-medium cursor-pointer transition-all hover:scale-[1.02] hover:opacity-90"
                    style={{
                      background: theme.card,
                      border: `1px solid ${theme.border}`,
                      color: theme.text,
                      backdropFilter: (themeId || profile.theme) === "glass" ? "blur(8px)" : undefined,
                      WebkitBackdropFilter: (themeId || profile.theme) === "glass" ? "blur(8px)" : undefined,
                    }}
                  >
                    <span className="text-base">{link.icon}</span>
                    <span>{link.title}</span>
                  </div>
                ))}
            </div>

            {/* Footer */}
            {profile.show_branding !== false && (
              <div className="mt-6 text-center text-[10px]" style={{ opacity: 0.3 }}>
                Powered by <strong>LinkForge</strong>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
