"use client";

import { useEffect, useState } from "react";
import { getTheme } from "@/lib/themes";
import { SOCIAL_PLATFORMS } from "@/lib/types";
import { sanitizeCSS, validateGAId, validateFBPixelId } from "@/lib/sanitize";
import type { Profile, Link, SocialLink } from "@/lib/types";

interface Props {
  profile: Profile;
  links: Link[];
  socialLinks: SocialLink[];
}

export function PublicPage({ profile, links, socialLinks }: Props) {
  const theme = { ...getTheme(profile.theme), ...(profile.custom_accent && { accent: profile.custom_accent }), ...(profile.custom_bg && { bg: profile.custom_bg }) };
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Track page view
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event_type: "page_view" }),
    }).catch(() => {});

    // Trigger staggered animation
    requestAnimationFrame(() => setVisible(true));
  }, []);

  const handleLinkClick = (linkId: string) => {
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event_type: "link_click", link_id: linkId }),
    }).catch(() => {});
  };

  const getSocialIcon = (platform: string) => {
    return SOCIAL_PLATFORMS.find((p) => p.id === platform)?.icon || "🔗";
  };

  const getEmbedUrl = (url: string): string | null => {
    // YouTube
    const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]+)/);
    if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;
    // Spotify
    const spMatch = url.match(/open\.spotify\.com\/(track|album|playlist|episode)\/([a-zA-Z0-9]+)/);
    if (spMatch) return `https://open.spotify.com/embed/${spMatch[1]}/${spMatch[2]}`;
    return null;
  };

  const buttonRadius =
    profile.button_style === "pill"
      ? "9999px"
      : profile.button_style === "square"
        ? "4px"
        : profile.button_style === "outline"
          ? "12px"
          : "12px";

  const isOutlineStyle = profile.button_style === "outline";
  const isAnimatedBg = ["glass", "aurora", "cyberpunk"].includes(profile.theme);
  const safeAvatarUrl = profile.avatar_url && /^https?:\/\//.test(profile.avatar_url) ? profile.avatar_url : null;

  return (
    <>
      {(() => {
        const validGA = validateGAId(profile.ga_tracking_id);
        return validGA ? (
          <script
            dangerouslySetInnerHTML={{
              __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', '${validGA}');
            `,
            }}
          />
        ) : null;
      })()}
      {(() => {
        const validFB = validateFBPixelId(profile.fb_pixel_id);
        return validFB ? (
          <script
            dangerouslySetInnerHTML={{
              __html: `
              !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
              n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
              n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
              t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
              document,'script','https://connect.facebook.net/en_US/fbevents.js');
              fbq('init', '${validFB}');
              fbq('track', 'PageView');
            `,
            }}
          />
        ) : null;
      })()}

      <div
        className="flex min-h-screen flex-col items-center justify-start"
        style={{ background: theme.bg, color: theme.text }}
      >
        {isAnimatedBg && (
          <div
            className="pointer-events-none fixed inset-0"
            style={{
              background: profile.theme === "glass"
                ? "radial-gradient(ellipse at 20% 50%, rgba(56,189,248,0.12) 0%, transparent 50%), radial-gradient(ellipse at 80% 50%, rgba(139,92,246,0.12) 0%, transparent 50%)"
                : profile.theme === "aurora"
                ? "radial-gradient(ellipse at 30% 20%, rgba(192,132,252,0.15) 0%, transparent 50%), radial-gradient(ellipse at 70% 80%, rgba(56,189,248,0.1) 0%, transparent 50%)"
                : "radial-gradient(ellipse at 20% 80%, rgba(34,211,238,0.1) 0%, transparent 50%), radial-gradient(ellipse at 80% 20%, rgba(168,85,247,0.1) 0%, transparent 50%)",
              animation: "pulse 8s ease-in-out infinite alternate",
            }}
          />
        )}
        <div className="w-full max-w-[480px] px-6 py-12">
          {/* Avatar */}
          <div
            className="mx-auto mb-4 flex h-24 w-24 items-center justify-center overflow-hidden rounded-full text-3xl font-bold"
            style={{
              border: `3px solid ${theme.accent}`,
              background: safeAvatarUrl
                ? `url(${safeAvatarUrl}) center/cover`
                : `linear-gradient(135deg, ${theme.accent}, #ec4899)`,
            }}
          >
            {!safeAvatarUrl && profile.display_name.charAt(0).toUpperCase()}
          </div>

          {/* Name & Bio */}
          <h1
            className="mb-1 text-center text-xl font-bold"
            style={{
              opacity: visible ? 1 : 0,
              transform: visible ? "translateY(0)" : "translateY(10px)",
              transition: "all 0.5s ease",
            }}
          >
            {profile.display_name}
          </h1>
          {profile.bio && (
            <p
              className="mx-auto mb-6 max-w-[320px] text-center text-sm leading-relaxed"
              style={{
                opacity: visible ? 0.7 : 0,
                transform: visible ? "translateY(0)" : "translateY(10px)",
                transition: "all 0.5s ease 0.1s",
              }}
            >
              {profile.bio}
            </p>
          )}

          {/* Social Icons */}
          {socialLinks.length > 0 && (
            <div
              className="mb-8 flex justify-center gap-3"
              style={{
                opacity: visible ? 1 : 0,
                transform: visible ? "translateY(0)" : "translateY(10px)",
                transition: "all 0.5s ease 0.2s",
              }}
            >
              {socialLinks.map((social) => (
                <a
                  key={social.id}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-10 w-10 items-center justify-center rounded-full text-base transition-transform hover:scale-110"
                  style={{
                    background: theme.card,
                    border: `1px solid ${theme.border}`,
                  }}
                >
                  {getSocialIcon(social.platform)}
                </a>
              ))}
            </div>
          )}

          {/* Links */}
          <div className="flex flex-col gap-3">
            {links.map((link, index) => {
              if (link.link_type === "header") {
                return (
                  <div
                    key={link.id}
                    className="mt-2 text-center text-xs font-semibold uppercase tracking-widest"
                    style={{
                      opacity: visible ? 0.5 : 0,
                      transform: visible ? "translateY(0)" : "translateY(15px)",
                      transition: `all 0.4s ease ${0.15 * (index + 2)}s`,
                    }}
                  >
                    {link.title}
                  </div>
                );
              }

              // Embed type
              if (link.link_type === "embed") {
                const embedUrl = getEmbedUrl(link.url);
                if (embedUrl) {
                  return (
                    <div
                      key={link.id}
                      className="overflow-hidden"
                      style={{
                        borderRadius: buttonRadius,
                        border: `1px solid ${theme.border}`,
                        opacity: visible ? 1 : 0,
                        transform: visible ? "translateY(0)" : "translateY(15px)",
                        transition: `all 0.4s ease ${0.1 * (index + 2)}s`,
                      }}
                    >
                      <iframe
                        src={embedUrl}
                        width="100%"
                        height={embedUrl.includes("spotify") ? 152 : 270}
                        frameBorder="0"
                        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                        allowFullScreen
                        style={{ display: "block" }}
                      />
                    </div>
                  );
                }
              }

              return (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleLinkClick(link.id)}
                  className="lf-link flex items-center gap-3 px-4 py-3.5 transition-all hover:scale-[1.02] hover:opacity-90"
                  style={{
                    background: isOutlineStyle ? "transparent" : theme.card,
                    border: `1px solid ${isOutlineStyle ? theme.accent : theme.border}`,
                    borderRadius: buttonRadius,
                    backdropFilter: profile.theme === "glass" ? "blur(12px)" : undefined,
                    WebkitBackdropFilter: profile.theme === "glass" ? "blur(12px)" : undefined,
                    boxShadow: `0 0 0 0 ${theme.accent}00`,
                    opacity: visible ? 1 : 0,
                    transform: visible ? "translateY(0)" : "translateY(15px)",
                    transition: `all 0.4s ease ${0.1 * (index + 2)}s, transform 0.15s, opacity 0.15s`,
                  }}
                >
                  {link.thumbnail_url ? (
                    <img
                      src={link.thumbnail_url}
                      alt=""
                      className="h-10 w-10 rounded-md object-cover"
                    />
                  ) : (
                    <span className="text-lg">{link.icon}</span>
                  )}
                  <span className="flex-1 text-sm font-medium">{link.title}</span>
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ opacity: 0.3 }}
                  >
                    <path d="M7 17L17 7M17 7H7M17 7V17" />
                  </svg>
                </a>
              );
            })}
          </div>

          {/* Email Collection */}
          {profile.collect_emails && <EmailCollector theme={theme} />}

          {/* Branding */}
          {profile.show_branding && (
            <p
              className="mt-10 text-center text-[10px]"
              style={{ opacity: 0.3 }}
            >
              Powered by <strong>LinkForge</strong>
            </p>
          )}
          {profile.show_branding && (
            <div className="mt-2 text-center text-[9px]" style={{ opacity: 0.15 }}>
              Built with Next.js &middot; Loads in &lt;100ms
            </div>
          )}
        </div>

        {/* Custom CSS */}
        {profile.custom_css && (
          <style dangerouslySetInnerHTML={{ __html: sanitizeCSS(profile.custom_css) }} />
        )}
        <style dangerouslySetInnerHTML={{ __html: `
          @keyframes pulse {
            0% { opacity: 0.5; transform: scale(1); }
            100% { opacity: 1; transform: scale(1.05); }
          }
          .lf-link:hover {
            box-shadow: 0 4px 20px ${theme.accent}33;
          }
          .lf-link {
            transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          }
        ` }} />
      </div>
    </>
  );
}

function EmailCollector({ theme }: { theme: ReturnType<typeof getTheme> }) {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    try {
      const res = await fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event_type: "email_collect", email }),
      });
      if (res.ok) {
        setSubmitted(true);
      } else {
        setEmail("");
        // silently fail — don't show error to visitor
      }
    } catch {
      // Network error — silently fail
    }
  };

  if (submitted) {
    return (
      <p className="mt-6 text-center text-sm" style={{ color: theme.accent }}>
        Thanks for subscribing!
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 flex gap-2">
      <input
        type="email"
        placeholder="Enter your email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
        className="flex-1 rounded-lg border px-3 py-2 text-sm"
        style={{
          background: theme.card,
          borderColor: theme.border,
          color: theme.text,
        }}
      />
      <button
        type="submit"
        className="rounded-lg px-4 py-2 text-sm font-semibold text-white"
        style={{ background: theme.accent }}
      >
        Subscribe
      </button>
    </form>
  );
}
