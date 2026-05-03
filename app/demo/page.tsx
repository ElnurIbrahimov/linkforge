import { PublicPage } from "@/components/PublicPage";
import type { Metadata } from "next";
import type { Profile, Link, SocialLink } from "@/lib/types";

export const metadata: Metadata = {
  title: "LinkForge Demo — See it live",
  description: "Live demo of a LinkForge self-hosted link page",
};

const DEMO_PROFILE: Profile = {
  id: "demo",
  user_id: "demo",
  display_name: "Alexa Chen",
  slug: "demo",
  bio: "Creative director & tech enthusiast. Building the future of digital identity.",
  avatar_url: null,
  theme: "midnight",
  button_style: "rounded",
  custom_css: null,
  font: "outfit",
  seo_title: null,
  seo_description: null,
  og_image_url: null,
  ga_tracking_id: null,
  fb_pixel_id: null,
  custom_accent: null,
  custom_bg: null,
  show_branding: true,
  collect_emails: false,
  webhook_url: null,
  retention_days: 90,
  smart_ordering_enabled: false,
  smart_link_ids: null,
  smart_weight_click: 1,
  smart_weight_verified_email: 0.1,
  smart_weight_conversion: 1,
  smart_default_conversion_value: 0,
  inbound_conversion_secret_hash: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

const DEMO_LINKS: Link[] = [
  { id: "1", profile_id: "demo", title: "Portfolio", url: "https://example.com", icon: "globe", thumbnail_url: null, link_type: "link", sort_order: 0, enabled: true, starts_at: null, expires_at: null, created_at: new Date().toISOString() },
  { id: "2", profile_id: "demo", title: "Latest Project", url: "https://example.com/project", icon: "star", thumbnail_url: null, link_type: "link", sort_order: 1, enabled: true, starts_at: null, expires_at: null, created_at: new Date().toISOString() },
  { id: "3", profile_id: "demo", title: "Creative Work", url: "https://example.com", icon: "camera", thumbnail_url: null, link_type: "header", sort_order: 2, enabled: true, starts_at: null, expires_at: null, created_at: new Date().toISOString() },
  { id: "4", profile_id: "demo", title: "Photography", url: "https://example.com/photo", icon: "camera", thumbnail_url: null, link_type: "link", sort_order: 3, enabled: true, starts_at: null, expires_at: null, created_at: new Date().toISOString() },
  { id: "5", profile_id: "demo", title: "Design Lab", url: "https://example.com/design", icon: "shopping", thumbnail_url: null, link_type: "link", sort_order: 4, enabled: true, starts_at: null, expires_at: null, created_at: new Date().toISOString() },
  { id: "6", profile_id: "demo", title: "Read My Blog", url: "https://example.com/blog", icon: "file", thumbnail_url: null, link_type: "link", sort_order: 5, enabled: true, starts_at: null, expires_at: null, created_at: new Date().toISOString() },
  { id: "7", profile_id: "demo", title: "Buy Me Coffee", url: "https://example.com/coffee", icon: "coffee", thumbnail_url: null, link_type: "link", sort_order: 6, enabled: true, starts_at: null, expires_at: null, created_at: new Date().toISOString() },
];

const DEMO_SOCIALS: SocialLink[] = [
  { id: "s1", profile_id: "demo", platform: "instagram", url: "https://instagram.com", sort_order: 0 },
  { id: "s2", profile_id: "demo", platform: "youtube", url: "https://youtube.com", sort_order: 1 },
  { id: "s3", profile_id: "demo", platform: "twitter", url: "https://x.com", sort_order: 2 },
  { id: "s4", profile_id: "demo", platform: "github", url: "https://github.com", sort_order: 3 },
];

export default function DemoPage() {
  return (
    <>
      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full px-4 py-2 shadow-2xl" style={{ background: "linear-gradient(135deg, #a78bfa, #ec4899)", color: "#fff" }}>
        <span className="text-sm font-black">Demo</span>
        <a href="/landing" className="text-xs font-bold underline opacity-80 hover:opacity-100">Get yours →</a>
      </div>
      <PublicPage
        profile={DEMO_PROFILE}
        links={DEMO_LINKS}
        socialLinks={DEMO_SOCIALS}
        slug="demo"
      />
    </>
  );
}