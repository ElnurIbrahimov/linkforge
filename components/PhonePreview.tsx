"use client";

import { getFontStack } from "@/lib/fonts";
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
  const currentTheme = getTheme(themeId || profile.theme || "midnight");
  const theme = {
    ...currentTheme,
    ...(profile.custom_accent && { accent: profile.custom_accent }),
    ...(profile.custom_bg && { bg: profile.custom_bg })
  };

  const isAnimatedBg = ["glass", "aurora", "cyberpunk"].includes(themeId || profile.theme || "midnight");
  const safeAvatarUrl = profile.avatar_url && /^https?:\/\//.test(profile.avatar_url) ? profile.avatar_url : null;

  const buttonRadius =
    profile.button_style === "pill"
      ? "9999px"
      : profile.button_style === "square"
        ? "6px"
        : profile.button_style === "outline"
          ? "12px"
          : "12px";

  const isOutlineStyle = profile.button_style === "outline";
  const fontFamily = getFontStack(profile.font);

  return (
    <div className="relative mx-auto w-full max-w-[300px]">
      <div
        className="relative overflow-hidden rounded-[3rem] p-3 shadow-[0_40px_100px_-20px_rgba(0,0,0,0.8),inset_0_0_0_2px_rgba(255,255,255,0.1)]"
        style={{
          background: "#0a0a0b",
        }}
      >
        {/* Glass reflection effect */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/[0.04] to-transparent" />

        {/* Notch */}
        <div className="absolute left-1/2 top-4 z-30 h-6 w-[120px] -translate-x-1/2 rounded-full bg-[#0a0a0b] shadow-inner" />

        {/* Screen Content */}
        <div
          className="relative overflow-hidden rounded-[2.2rem] transition-all duration-500"
          style={{ 
            background: theme.bg, 
            color: theme.text, 
            fontFamily,
            minHeight: 580,
            maxHeight: 580,
            overflowY: 'auto'
          }}
        >
          {/* Animated Blobs (scaled down version) */}
          {isAnimatedBg && (
            <div className="pointer-events-none absolute inset-0 opacity-40">
              <div className="absolute top-[-10%] left-[-10%] h-32 w-32 rounded-full bg-fuchsia-500/30 blur-2xl animate-pulse" />
              <div className="absolute bottom-[-10%] right-[-10%] h-32 w-32 rounded-full bg-cyan-500/30 blur-2xl animate-pulse delay-1000" />
            </div>
          )}

          <div className="relative z-10 flex flex-col items-center px-6 py-12 scrollbar-none">
            {/* Avatar */}
            <div className="relative mb-5 h-20 w-20">
              <div className="absolute -inset-0.5 rounded-full bg-gradient-to-r from-fuchsia-600 to-cyan-600 opacity-50 blur-sm" />
              <div
                className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full border-2 border-white/10 text-2xl font-black shadow-xl"
                style={{
                  background: safeAvatarUrl 
                    ? `url(${safeAvatarUrl}) center/cover` 
                    : `linear-gradient(135deg, ${theme.accent}, #ec4899)`,
                }}
              >
                {!safeAvatarUrl && (profile.display_name || "U").charAt(0).toUpperCase()}
              </div>
            </div>

            <h3 className="mb-1.5 text-center text-lg font-black tracking-tight">
              {profile.display_name || "Your Name"}
            </h3>
            <p className="mb-6 text-center text-[11px] font-medium leading-relaxed opacity-70">
              {profile.bio || "Digital creator & linkforge enthusiast"}
            </p>

            {/* Social Icons */}
            {socialLinks.length > 0 && (
              <div className="mb-8 flex flex-wrap justify-center gap-3">
                {socialLinks.map((s) => (
                  <span
                    key={s.id}
                    className="flex h-9 w-9 items-center justify-center rounded-xl shadow-md transition-transform active:scale-95"
                    style={{ background: theme.card, border: `1px solid ${theme.border}` }}
                  >
                    <span className="text-[14px]">
                      {SOCIAL_PLATFORMS.find((p) => p.id === s.platform)?.icon || "🔗"}
                    </span>
                  </span>
                ))}
              </div>
            )}

            {/* Links List */}
            <div className="flex w-full flex-col gap-3">
              {links
                .filter((l) => l.enabled)
                .map((link) => {
                   if (link.link_type === 'header') {
                      return (
                        <div key={link.id} className="mt-4 mb-1 text-center text-[9px] font-black uppercase tracking-[0.2em] opacity-50" style={{ color: theme.accent }}>
                           {link.title}
                        </div>
                      );
                   }
                   
                   return (
                    <div
                      key={link.id}
                      className="group flex items-center gap-3 px-3.5 py-2.5 shadow-lg transition-all active:scale-[0.98]"
                      style={{
                        background: isOutlineStyle ? "transparent" : theme.card,
                        border: `1px solid ${isOutlineStyle ? theme.accent : theme.border}`,
                        color: theme.text,
                        borderRadius: buttonRadius,
                        backdropFilter: (themeId || profile.theme) === "glass" ? "blur(12px)" : undefined,
                      }}
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-black/10 text-lg shadow-inner">
                        {link.icon}
                      </div>
                      <span className="flex-1 truncate text-[12px] font-bold tracking-wide">
                        {link.title}
                      </span>
                    </div>
                  );
                })}
            </div>

            {/* Branding */}
            {profile.show_branding !== false && (
              <div className="mt-12 text-center opacity-40">
                <span className="text-[8px] font-bold uppercase tracking-[0.2em]">Powered by</span>
                <div className="mt-1 flex items-center justify-center gap-1.5 text-[11px] font-black tracking-tight">
                  <div className="h-4 w-4 rounded-md text-[7px] text-white flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${theme.accent}, #ec4899)` }}>LF</div>
                  LinkForge
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      
      {/* Reflection Effect */}
      <div className="pointer-events-none absolute -inset-x-2 top-0 h-40 bg-gradient-to-b from-white/5 to-transparent blur-2xl" />
    </div>
  );
}
