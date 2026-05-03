import { z } from "zod";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const zThemeId = z.enum([
  "midnight",
  "sunrise",
  "ocean",
  "forest",
  "noir",
  "cream",
  "glass",
  "aurora",
  "sunset-blaze",
  "cyberpunk",
]);

export const zButtonStyle = z.enum(["rounded", "pill", "square", "outline"]);

export const zLinkType = z.enum(["link", "header", "embed", "countdown"]);

export const zFontId = z.enum([
  "outfit",
  "inter",
  "dm-sans",
  "space-grotesk",
  "plus-jakarta",
]);

export const zEventType = z.enum(["page_view", "link_click", "email_collect"]);

export const zRankingDecision = z.object({
  profile_id: z.string().regex(UUID_RE),
  slug: z.string().max(100),
  context_key: z.string().max(100),
  decision_key: z.string().max(100),
  ordered_link_ids: z.array(z.string().regex(UUID_RE)),
  link_positions: z.array(z.number().int().min(0)),
  utm_source: z.string().max(100).optional(),
  utm_medium: z.string().max(100).optional(),
  utm_campaign: z.string().max(100).optional(),
  referrer_class: z.string().max(50).optional(),
});

export const zConversionEvent = z.object({
  lf_click_id: z.string().regex(UUID_RE, "Invalid lf_click_id format").optional(),
  event_name: z.string().min(1).max(100),
  value: z.number().min(0).default(0),
  currency: z.string().max(10).default("USD"),
  external_id: z.string().max(200).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const zProfileUpdate = z.object({
  display_name: z.string().max(75, "Display name must be 75 characters or less").optional(),
  bio: z.string().max(160, "Bio must be 160 characters or less").nullable().optional(),
  custom_css: z.string().max(5000, "Custom CSS must be 5000 characters or less").nullable().optional(),
  theme: zThemeId.optional(),
  button_style: zButtonStyle.optional(),
  font: zFontId.optional(),
  seo_title: z.string().max(100, "SEO title must be 100 characters or less").nullable().optional(),
  seo_description: z.string().max(160, "SEO description must be 160 characters or less").nullable().optional(),
  custom_accent: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Accent must be a valid hex color").nullable().optional(),
  custom_bg: z.string().max(500, "Custom background must be 500 characters or less").nullable().optional(),
  show_branding: z.boolean().optional(),
  collect_emails: z.boolean().optional(),
  smart_ordering_enabled: z.boolean().optional(),
  retention_days: z.number().int().min(30, "Retention must be at least 30 days").max(3650, "Retention must be at most 10 years").optional(),
  webhook_url: z.string()
    .url("Invalid webhook URL")
    .regex(/^https:\/\//, "Webhook URL must use HTTPS")
    .max(500, "Webhook URL must be 500 characters or less")
    .nullable()
    .optional(),
  ga_tracking_id: z.string().regex(/^G-[A-Z0-9]+$/i, "Invalid GA ID format").nullable().optional(),
  fb_pixel_id: z.string().regex(/^\d+$/, "Invalid FB Pixel ID format").nullable().optional(),
  smart_weight_click: z.number().min(0).max(10).optional(),
  smart_weight_verified_email: z.number().min(0).max(10).optional(),
  smart_weight_conversion: z.number().min(0).max(10).optional(),
  smart_default_conversion_value: z.number().min(0).max(1000000).optional(),
  inbound_conversion_secret: z.string().min(16).max(200).optional(),
});

export const zLink = z.object({
  title: z.string().min(1, "Title is required").max(100, "Title must be 100 characters or less"),
  url: z.string().min(1, "URL is required").max(500, "URL must be 500 characters or less").refine(
    (v) => v === "#" || (() => { try { new URL(v); return true; } catch { return false; } })(),
    { message: "Invalid URL" }
  ),
  icon: z.string().max(50, "Icon must be 50 characters or less").default("🔗"),
  link_type: zLinkType.default("link"),
  enabled: z.boolean().default(true),
  starts_at: z.string().datetime().nullable().optional(),
  expires_at: z.string().datetime().nullable().optional(),
});

export const zLinkUpdate = zLink.partial();

export const zLinkPatch = zLink
  .partial()
  .strict("Unknown fields are not allowed");

export const zTrackEvent = z.object({
  event_type: zEventType,
  link_id: z.string().regex(UUID_RE, "Invalid link_id format").optional(),
  email: z.string().email("Invalid email format").optional(),
  referrer: z.string().url("Invalid referrer URL").max(500, "Referrer must be 500 characters or less").optional(),
  website: z.string().max(0, "Invalid").optional(),
});

export const zEmailCollect = z.object({
  email: z.string().email("Invalid email format"),
  referrer: z.string().url("Invalid referrer URL").max(500).optional(),
});

export const zImportLink = z.object({
  url: z
    .string()
    .url("Invalid URL")
    .includes("linktr.ee", { message: "URL must be from Linktree" }),
  title: z.string().max(100).optional(),
});

export const zSetupAccount = z.object({
  email: z.string().email("Invalid email format"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain an uppercase letter")
    .regex(/[0-9]/, "Password must contain a number"),
});

export const zSetupProfile = z.object({
  display_name: z.string().min(1, "Display name is required").max(75),
  bio: z.string().max(160).optional(),
});

export const zSetupLink = z.object({
  title: z.string().min(1, "Title is required").max(100),
  url: z.string().url("Invalid URL").max(500),
  icon: z.string().max(50).default("🔗"),
});

export const zSetupInput = z.object({
  email: z.string().email("Invalid email format"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain an uppercase letter")
    .regex(/[0-9]/, "Password must contain a number"),
  display_name: z.string().min(1, "Display name is required").max(75),
  bio: z.string().max(160).optional(),
  links: z.array(zSetupLink).max(50, "Maximum 50 links allowed"),
});

export const zUnfurlPayload = z.object({
  url: z.string().min(1).max(500),
});

export const zVerifyEmailToken = z.object({
  token: z.string().length(32, "Token must be exactly 32 characters"),
});

export const zImportLinksPayload = z.object({
  url: z.string().url("Invalid URL").max(500).refine(
    (v) => v.includes("linktr.ee"),
    { message: "URL must be from Linktree" }
  ),
});

export function validateWithSchema<T>(schema: z.ZodSchema<T>, data: unknown): {
  success: boolean;
  data?: T;
  errors?: string[];
} {
  const result = schema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  const errors = result.error.issues.map((issue) => issue.message);
  return { success: false, errors };
}