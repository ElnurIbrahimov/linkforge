"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Globe,
  Mail,
  ExternalLink,
  Play,
  Music,
  ShoppingBag,
  Heart,
  Star,
  Send,
  MessageCircle,
  Coffee,
  Camera,
  Video,
  Hash,
  Terminal,
  Briefcase,
  Headphones,
  FileText,
  ShoppingCart,
  CreditCard,
  MapPin,
  Share2,
  ArrowUpRight,
  CheckCircle2,
  Timer,
  Sparkles
} from "lucide-react";
import { getFontStack } from "@/lib/fonts";
import { getTheme } from "@/lib/themes";
import { sanitizeCSS } from "@/lib/sanitize";
import { createClient } from "@/lib/supabase/client";
import Image from "next/image";
import type { Profile, Link, SocialLink } from "@/lib/types";

interface Props {
  profile: Profile;
  links: Link[];
  socialLinks: SocialLink[];
  slug?: string;
  smartOrderingActive?: boolean;
  segmentKey?: string | null;
  profileId?: string;
  decisionToken?: string;
  clickTokens?: Map<string, string>;
}

const iconMap: Record<string, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  "globe": Globe, "🌐": Globe,
  "instagram": Camera, "📸": Camera,
  "youtube": Video, "▶️": Video,
  "twitter": Hash, "𝕏": Hash,
  "github": Terminal, "🐙": Terminal,
  "linkedin": Briefcase, "💼": Briefcase,
  "mail": Mail, "📧": Mail,
  "external": ExternalLink, "🔗": ExternalLink,
  "play": Play, "music": Music, "🎧": Headphones,
  "shopping": ShoppingBag, "🛍️": ShoppingBag,
  "heart": Heart, "❤️": Heart,
  "star": Star, "⭐": Star,
  "send": Send, "telegram": Send,
  "chat": MessageCircle, "💬": MessageCircle,
  "coffee": Coffee, "☕": Coffee,
  "file": FileText, "📄": FileText,
  "cart": ShoppingCart, "🛒": ShoppingCart,
  "card": CreditCard, "💳": CreditCard,
  "location": MapPin, "📍": MapPin,
  "timer": Timer, "⏳": Timer, "🕒": Timer,
};

function DynamicIcon({ name, className = "h-5 w-5" }: { name: string, className?: string }) {
  const IconComponent = iconMap[name.toLowerCase()] || iconMap[name] || ArrowUpRight;
  return <IconComponent className={className} strokeWidth={1.5} />;
}

function VisitorCounter({ slug, profileId }: { slug?: string; profileId?: string }) {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (!profileId) return;

    const supabase = createClient();

    fetch(`/api/visitors?u=${encodeURIComponent(slug || "")}`)
      .then(r => r.json())
      .then(d => setCount(d.count))
      .catch(() => { /* visitor counter fetch is non-critical, ignore failure */ });

    const channel = supabase
      .channel(`visitors:${profileId}`)
      .on("broadcast", { event: "page_view" }, () => {
        fetch(`/api/visitors?u=${encodeURIComponent(slug || "")}`)
          .then(r => r.json())
          .then(d => setCount(d.count))
          .catch(() => { /* visitor counter fetch is non-critical, ignore failure */ });
      })
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [profileId, slug]);

  if (!count || count < 2) return null;

  return (
    <div className="col-span-full mt-8 flex items-center justify-center gap-2" style={{ color: "color-mix(in srgb, var(--theme-text, rgba(255,255,255,0.2)) 50%, transparent)" }}>
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
      </span>
      <span className="text-[11px] font-bold tracking-wide">
        {count} {count === 1 ? "person" : "people"} visited today
      </span>
    </div>
  );
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function formatSegmentBadge(segmentKey: string): string {
  const parts = segmentKey.split("|");
  const device = parts[0] === "*" ? null : parts[0];
  const country = parts[1] === "*" ? null : parts[1];

  const segments: string[] = [];
  if (device) segments.push(capitalize(device));
  if (country && country.length === 2) segments.push(country);
  return segments.join(" in ") || "you";
}

export function PublicPage({ profile, links, socialLinks, slug, smartOrderingActive, segmentKey, decisionToken, clickTokens }: Props) {
  const theme = useMemo(() => ({
    ...getTheme(profile.theme),
    ...(profile.custom_accent && { accent: profile.custom_accent }),
    ...(profile.custom_bg && { bg: profile.custom_bg }),
   }), [profile.theme, profile.custom_accent, profile.custom_bg]);
  const [mounted, setMounted] = useState(false);
  const fontFamily = getFontStack(profile.font);
  const orderedLinks = useMemo(() => links, [links]);

  useEffect(() => {
    requestAnimationFrame(() => setMounted(true));
  }, []);

  const getSocialIcon = (platform: string) => {
    const Icon = iconMap[platform.toLowerCase()];
    return Icon ? <Icon className="h-5 w-5" strokeWidth={1.5} /> : <Share2 className="h-5 w-5" strokeWidth={1.5} />;
  };

  const getEmbedUrl = (url: string): string | null => {
    const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/);
    if (ytMatch && /^[a-zA-Z0-9_-]{11}$/.test(ytMatch[1])) {
      return `https://www.youtube.com/embed/${ytMatch[1]}`;
    }
    const spMatch = url.match(/open\.spotify\.com\/(track|album|playlist|episode)\/([a-zA-Z0-9]+)/);
    if (spMatch && /^[a-zA-Z0-9]+$/.test(spMatch[2])) {
      return `https://open.spotify.com/embed/${spMatch[1]}/${spMatch[2]}`;
    }
    return null;
  };

  return (
    <div
      id="linkforge-custom"
      className="public-page grain relative min-h-screen selection:bg-white selection:text-black overflow-x-hidden"
      style={{
        "--theme-bg": theme.bg,
        "--theme-text": theme.text,
        "--theme-card": theme.card,
        "--theme-accent": theme.accent,
        "--theme-border": theme.border,
        background: theme.bg,
        color: theme.text,
        fontFamily,
      } as React.CSSProperties}
    >
      {/* Ambient blobs */}
      <div className="pointer-events-none fixed inset-0">
        <div
          className="absolute left-[-10%] top-[-10%] h-[60vw] w-[60vw] rounded-full blur-[140px]"
          style={{ background: "var(--theme-text)", opacity: 0.02 }}
        />
        <div
          className="absolute bottom-[-10%] right-[-5%] h-[50vw] w-[50vw] rounded-full blur-[140px]"
          style={{ background: "var(--theme-accent)", opacity: 0.03 }}
        />
      </div>

      <main className="relative z-10 mx-auto max-w-[1100px] px-4 py-8 min-[430px]:px-6 sm:px-10 sm:py-20">
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:px-4 focus:py-2 focus:text-sm focus:font-bold" style={{ background: "var(--theme-accent)", color: "var(--theme-bg)" }}>
          Skip to content
        </a>
        {/* Header */}
        <section className="mb-8 grid grid-cols-1 gap-6 lg:mb-16 lg:grid-cols-[1fr,260px] lg:items-end lg:gap-10 min-[430px]:mb-12">
          <div className="flex flex-col gap-6">
            <div
              className="group relative h-20 w-20 overflow-hidden rounded-2xl p-0.5 min-[430px]:h-24 min-[430px]:w-24 sm:h-28 sm:w-28"
              style={{ background: "var(--theme-card)", border: "1px solid var(--theme-border)" }}
            >
              {profile.avatar_url ? (
                <Image
                  src={profile.avatar_url}
                  alt={profile.display_name}
                  fill
                  sizes="112px"
                  className="rounded-[0.9rem] object-cover grayscale-[0.4] transition-all duration-1000 group-hover:grayscale-0 group-hover:scale-105"
                />
              ) : (
                <div
                  className="h-full w-full rounded-[0.9rem]"
                  style={{ background: `linear-gradient(135deg, ${theme.accent}40, ${theme.accent}10)` }}
                />
              )}
            </div>
            <div className="space-y-4">
              <h1 className="text-4xl font-black tracking-tightest leading-[0.95] min-[430px]:text-5xl sm:text-6xl lg:text-7xl">
                {profile.display_name.split(' ').map((word, i) => (
                  <span
                    key={i}
                    style={{ color: i === 0 ? theme.text : `color-mix(in srgb, ${theme.text} 55%, transparent)` }}
                  >
                    {i > 0 && <br />}{word}
                  </span>
                ))}
              </h1>
              <p
                className="max-w-[400px] text-base font-medium leading-relaxed min-[430px]:text-lg sm:text-xl"
                style={{ color: "color-mix(in srgb, var(--theme-text) 60%, transparent)" }}
              >
                {profile.bio || "Digital artisan based in the multiverse. Crafting high-fidelity experiences."}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-4 lg:items-end lg:gap-5">
            <div className="flex flex-wrap gap-2.5">
              {socialLinks.map((s) => (
                <a
                  key={s.id}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Visit ${s.platform}`}
                  className="flex h-10 w-10 items-center justify-center rounded-xl transition-all hover:-translate-y-0.5 min-[430px]:h-11 min-[430px]:w-11"
                  style={{
                    background: "var(--theme-card)",
                    border: "1px solid var(--theme-border)",
                    color: "color-mix(in srgb, var(--theme-text) 70%, transparent)",
                  }}
                >
                  {getSocialIcon(s.platform)}
                </a>
              ))}
            </div>
            <div
              className="text-[9px] font-black uppercase tracking-[0.5em]"
              style={{ color: "color-mix(in srgb, var(--theme-text) 35%, transparent)" }}
            >
              Coordinates
            </div>
          </div>
        </section>

        {/* Bento Grid */}
        <div role="list" id="main-content" className="grid grid-cols-1 gap-3 min-[430px]:gap-2 min-[430px]:grid-cols-2 sm:grid-cols-4 sm:gap-5">
          {orderedLinks.map((link, index) => {
            const isWide = index === 0 || link.link_type === 'embed';
            const isTall = index === 1;
            
            if (link.link_type === 'header') {
               return (
                  <div key={link.id} role="listitem" className="col-span-full mt-12 mb-4">
                     <h3
                      className="flex items-center gap-4 text-[10px] font-black uppercase tracking-[0.5em]"
                      style={{ color: "color-mix(in srgb, var(--theme-text) 30%, transparent)" }}
                    >
                      <span className="h-px flex-1" style={{ background: "var(--theme-border)" }} />
                      {link.title}
                      <span className="h-px flex-1" style={{ background: "var(--theme-border)" }} />
                    </h3>
                 </div>
               );
            }

            if (link.link_type === 'embed') {
               const embedUrl = getEmbedUrl(link.url);
               return (
                 <div
                   key={link.id}
                   role="listitem"
                   className="col-span-full overflow-hidden rounded-[2rem] p-2 backdrop-blur-3xl"
                   style={{ background: "var(--theme-card)", border: "1px solid var(--theme-border)" }}
                 >
                   {embedUrl && (
                     <iframe
                        src={embedUrl}
                        width="100%"
                        height={embedUrl.includes("spotify") ? 152 : 400}
                        frameBorder="0"
                        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                        allowFullScreen
                        className="rounded-[1.5rem]"
                     />
                   )}
                 </div>
               );
            }

            if (link.link_type === 'countdown') {
               const targetDate = link.starts_at ? new Date(link.starts_at) : null;
               return (
                 <div
                   key={link.id}
                   role="listitem"
                   className="col-span-full overflow-hidden rounded-[2rem] p-6 backdrop-blur-3xl min-[430px]:p-8"
                   style={{ background: "var(--theme-card)", border: "1px solid var(--theme-border)" }}
                 >
                   <CountdownTimer targetDate={targetDate} title={link.title} accent={theme.accent} icon={link.icon} />
                 </div>
               );
            }

            const buttonStyle = profile.button_style || "rounded";
            const styleClasses = {
              rounded: "rounded-[1.75rem] min-[430px]:rounded-3xl",
              pill: "rounded-full",
              square: "rounded-none",
              outline: "rounded-[1.75rem] min-[430px]:rounded-3xl bg-transparent border-2",
            }[buttonStyle];

            return (
              <a
                key={link.id}
                href={clickTokens?.get(link.id) ? `/r/${clickTokens.get(link.id)}` : link.url}
                target="_blank"
                rel="noopener noreferrer"
                 className={`bento-item group relative overflow-hidden backdrop-blur-3xl transition-all duration-500 ${
                   isWide ? "col-span-full min-[430px]:col-span-2" : "col-span-full min-[430px]:col-span-1"
                 } ${isTall ? "row-span-1 sm:row-span-2" : ""} ${
                   styleClasses
                 } flex flex-row items-center gap-4 p-4 min-[430px]:flex-col min-[430px]:justify-between min-[430px]:p-5 min-[430px]:gap-0`}
                 style={buttonStyle === "outline"
                   ? { background: "transparent", borderColor: "var(--theme-border)" }
                   : { background: "var(--theme-card)", border: "1px solid var(--theme-border)" }}
              >
                <div
                  className="absolute inset-0 opacity-0 transition-opacity duration-700 group-hover:opacity-100"
                  style={{ background: `linear-gradient(135deg, color-mix(in srgb, ${theme.accent} 5%, transparent), transparent)` }}
                />
                
                <div
                  className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-500 group-hover:scale-110 min-[430px]:h-12 min-[430px]:w-12"
                  style={{ background: "var(--theme-card)", color: "color-mix(in srgb, var(--theme-text) 65%, transparent)" }}
                >
                   {link.thumbnail_url ? (
                     <Image src={link.thumbnail_url} alt={link.title} fill sizes="48px" className="object-cover rounded-lg" />
                   ) : (
                     <DynamicIcon name={link.icon} className="h-5 w-5 min-[430px]:h-6 min-[430px]:w-6" />
                   )}
                </div>

                <div className="relative z-10 min-w-0 flex-1 min-[430px]:mt-7 min-[430px]:w-full">
                  <h4 className="text-sm font-black tracking-tight leading-tight min-[430px]:text-base sm:text-lg lg:text-xl truncate min-[430px]:truncate-none">{link.title}</h4>
                  <div
                    className="mt-1 hidden items-center gap-1.5 text-[11px] font-semibold tracking-wide transition-all duration-300 group-hover:translate-x-1 min-[430px]:mt-2.5 min-[430px]:flex"
                    style={{ color: "var(--theme-accent)" }}
                  >
                    Visit
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" strokeWidth={2.5} />
                  </div>
                </div>

                <ArrowUpRight className="relative z-10 h-4 w-4 shrink-0 min-[430px]:hidden" style={{ color: "var(--theme-accent)" }} strokeWidth={2.5} />
              </a>
            );
          })}

          {/* Email Module */}
          {profile.collect_emails && (
            <div
              className="col-span-full mt-8 flex flex-col items-center justify-center rounded-[2rem] px-6 py-12 text-center backdrop-blur-2xl min-[430px]:mt-12 min-[430px]:rounded-[2.5rem] min-[430px]:px-8 min-[430px]:py-16 sm:col-span-2 sm:mt-0"
              style={{ background: "var(--theme-card)", border: "1px solid var(--theme-border)" }}
            >
                <EmailCollector theme={theme} slug={slug} decisionToken={decisionToken} />
            </div>
          )}

          {/* Visitor Counter */}
          <VisitorCounter slug={slug} />
          {smartOrderingActive && (
            <div className="col-span-full flex items-center justify-center gap-2 rounded-full py-2" style={{ color: "color-mix(in srgb, var(--theme-text) 50%, transparent)" }}>
              <Sparkles className="h-3 w-3" strokeWidth={1.5} style={{ color: "var(--accent)" }} />
              <span className="text-[10px] font-medium uppercase tracking-[0.15em]">Personalized{segmentKey ? ` for ${formatSegmentBadge(segmentKey)}` : " for you"}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <footer
          className="mt-20 flex flex-col items-center justify-between gap-6 pt-10 min-[430px]:mt-24 sm:mt-32 sm:flex-row sm:gap-8 sm:pt-12"
          style={{ borderTop: "1px solid var(--theme-border)" }}
        >
           <div className="flex items-center gap-3">
              <div
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[9px] font-black"
                style={{ background: theme.accent, color: theme.bg.includes("gradient") ? "#fff" : theme.bg }}
              >
                LF
              </div>
              <span
                className="text-[11px] font-black tracking-[0.3em] uppercase"
                style={{ color: "color-mix(in srgb, var(--theme-text) 45%, transparent)" }}
              >
                LinkForge Studio
              </span>
           </div>
           <p
             className="text-[9px] font-bold uppercase tracking-[0.5em]"
             style={{ color: "color-mix(in srgb, var(--theme-text) 30%, transparent)" }}
           >
             Handcrafted Precision &middot; 2026
           </p>
        </footer>
      </main>

      {profile.custom_css && (
        <style dangerouslySetInnerHTML={{ __html: `#linkforge-custom { ${sanitizeCSS(profile.custom_css)} }` }} />
      )}
    </div>
  );
}

function CountdownTimer({ targetDate, title, accent, icon }: { targetDate: Date | null; title: string; accent: string; icon: string }) {
  const [timeLeft, setTimeLeft] = useState<{ days: number; hours: number; minutes: number; seconds: number } | null>(null);

  useEffect(() => {
    if (!targetDate) return;

    const calc = () => {
      const now = new Date().getTime();
      const diff = targetDate.getTime() - now;
      if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0 };
      return {
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        minutes: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((diff % (1000 * 60)) / 1000),
      };
    };

    setTimeLeft(calc());
    const interval = setInterval(() => setTimeLeft(calc()), 1000);
    return () => clearInterval(interval);
  }, [targetDate]);

  if (!targetDate || !timeLeft) {
    return (
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <DynamicIcon name={icon} className="h-6 w-6" />
        <h4 className="text-lg font-black tracking-tight">{title}</h4>
        <p className="text-sm" style={{ color: "color-mix(in srgb, var(--theme-text) 50%, transparent)" }}>
          Set a start date to activate the countdown
        </p>
      </div>
    );
  }

  const isExpired = timeLeft.days === 0 && timeLeft.hours === 0 && timeLeft.minutes === 0 && timeLeft.seconds === 0;

  return (
    <div className="flex flex-col items-center gap-4 py-2 text-center">
      <DynamicIcon name={icon} className="h-6 w-6" />
      <h4 className="text-lg font-black tracking-tight">{title}</h4>
      {isExpired ? (
        <div className="text-2xl font-black" style={{ color: accent }}>Launched!</div>
      ) : (
        <div className="flex gap-3">
          {[
            { value: timeLeft.days, label: "Days" },
            { value: timeLeft.hours, label: "Hrs" },
            { value: timeLeft.minutes, label: "Min" },
            { value: timeLeft.seconds, label: "Sec" },
          ].map((unit) => (
            <div key={unit.label} className="flex flex-col items-center">
              <div
                className="flex h-14 w-14 items-center justify-center rounded-xl text-xl font-black tabular-nums min-[430px]:h-16 min-[430px]:w-16 min-[430px]:text-2xl"
                style={{ background: "var(--theme-card)", border: "1px solid var(--theme-border)" }}
              >
                {String(unit.value).padStart(2, "0")}
              </div>
              <span className="mt-1 text-[9px] font-bold uppercase tracking-widest" style={{ color: "color-mix(in srgb, var(--theme-text) 50%, transparent)" }}>
                {unit.label}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EmailCollector({ theme, slug, decisionToken }: { theme: { accent: string; bg: string; text: string; card: string; border: string }; slug?: string; decisionToken?: string }) {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    try {
      const trackUrl = slug ? `/api/track?u=${encodeURIComponent(slug)}` : "/api/track";
      const res = await fetch(trackUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event_type: "email_collect", email, decision_token: decisionToken || undefined }),
      });
      if (res.ok) setSubmitted(true);
    } catch { /* network error — silent for visitor UX */ }
    setLoading(false);
  };

  if (submitted) {
    return (
      <div className="flex flex-col items-center justify-center animate-in fade-in duration-700">
        <div
          className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl"
          style={{ background: "var(--theme-card)" }}
        >
          <CheckCircle2 className="h-7 w-7 text-green-400" strokeWidth={2} />
        </div>
        <h3 className="text-xl font-black">You're in.</h3>
        <p className="mt-1 text-sm" style={{ color: "color-mix(in srgb, var(--theme-text) 55%, transparent)" }}>
          We'll keep you updated.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[320px]">
      <h3 className="text-2xl font-black tracking-tighter">Stay Synchronized.</h3>
      <p className="mt-3 text-sm font-medium" style={{ color: "color-mix(in srgb, var(--theme-text) 55%, transparent)" }}>
        Join the elite updates.
      </p>
      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-3">
        <div className="relative group">
          <Mail
            className="absolute left-5 top-1/2 -translate-y-1/2 h-4 w-4 transition-colors"
            style={{ color: "color-mix(in srgb, var(--theme-text) 40%, transparent)" }}
          />
          <input
            type="email"
            placeholder="you@studio.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full rounded-xl py-4 pl-12 pr-5 text-xs font-bold outline-none transition-all"
            style={{
              background: "var(--theme-card)",
              border: "1px solid var(--theme-border)",
              color: theme.text,
            }}
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl py-4 text-[10px] font-black uppercase tracking-[0.3em] transition-all hover:opacity-90 active:scale-[0.98]"
          style={{ background: theme.accent, color: theme.bg.includes("gradient") ? "#fff" : theme.bg }}
        >
          {loading ? "..." : "Join Studio"}
        </button>
      </form>
    </div>
  );
}
