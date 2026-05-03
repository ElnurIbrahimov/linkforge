// ── Discriminated union types ──────────────────────────────────────────
export type ThemeId = "midnight" | "sunrise" | "ocean" | "forest" | "noir" | "cream" | "glass" | "aurora" | "sunset-blaze" | "cyberpunk";
export type ButtonStyle = "rounded" | "pill" | "square" | "outline";
export type LinkType = "link" | "header" | "embed" | "countdown";
export type FontId = "outfit" | "inter" | "dm-sans" | "space-grotesk" | "plus-jakarta";
export type SocialPlatformId = "twitter" | "instagram" | "youtube" | "linkedin" | "tiktok" | "github" | "discord" | "twitch" | "spotify" | "email";
export type EventType = "page_view" | "link_click" | "email_collect";

// ── Interfaces ────────────────────────────────────────────────────────
export interface Profile {
  id: string;
  user_id: string;
  display_name: string;
  slug: string;
  bio: string | null;
  avatar_url: string | null;
  theme: ThemeId;
  button_style: ButtonStyle;
  custom_css: string | null;
  font: FontId;
  seo_title: string | null;
  seo_description: string | null;
  og_image_url: string | null;
  ga_tracking_id: string | null;
  fb_pixel_id: string | null;
  custom_accent: string | null;
  custom_bg: string | null;
  show_branding: boolean;
  collect_emails: boolean;
  webhook_url: string | null;
  retention_days: number;
  smart_ordering_enabled: boolean;
  smart_link_ids: string[] | null;
  smart_weight_click: number;
  smart_weight_verified_email: number;
  smart_weight_conversion: number;
  smart_default_conversion_value: number;
  inbound_conversion_secret_hash: string | null;
  created_at: string;
  updated_at: string;
}

export interface Link {
  id: string;
  profile_id: string;
  title: string;
  url: string;
  icon: string;
  thumbnail_url: string | null;
  link_type: LinkType;
  sort_order: number;
  enabled: boolean;
  starts_at: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface SocialLink {
  id: string;
  profile_id: string;
  platform: SocialPlatformId;
  url: string;
  sort_order: number;
}

export interface AnalyticsEvent {
  id: string;
  profile_id: string;
  link_id: string | null;
  event_type: EventType;
  referrer: string | null;
  country: string | null;
  city: string | null;
  device_type: string | null;
  browser: string | null;
  created_at: string;
}

export interface CollectedEmail {
  id: string;
  profile_id: string;
  email: string;
  verified: boolean;
  verify_token: string | null;
  verify_token_expires_at: string | null;
  created_at: string;
}

// ── Constants ─────────────────────────────────────────────────────────
export const FONT_OPTIONS: readonly { id: FontId; label: string }[] = [
  { id: "outfit", label: "Outfit" },
  { id: "inter", label: "Inter" },
  { id: "dm-sans", label: "DM Sans" },
  { id: "space-grotesk", label: "Space Grotesk" },
  { id: "plus-jakarta", label: "Plus Jakarta Sans" },
] as const;

export const SOCIAL_PLATFORMS: readonly { id: SocialPlatformId; label: string; icon: string }[] = [
  { id: "twitter", label: "X / Twitter", icon: "𝕏" },
  { id: "instagram", label: "Instagram", icon: "📸" },
  { id: "youtube", label: "YouTube", icon: "▶️" },
  { id: "linkedin", label: "LinkedIn", icon: "💼" },
  { id: "tiktok", label: "TikTok", icon: "🎵" },
  { id: "github", label: "GitHub", icon: "🐙" },
  { id: "discord", label: "Discord", icon: "💬" },
  { id: "twitch", label: "Twitch", icon: "🟣" },
  { id: "spotify", label: "Spotify", icon: "🎧" },
  { id: "email", label: "Email", icon: "📧" },
] as const;
