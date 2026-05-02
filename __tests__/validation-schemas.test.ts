import { describe, it, expect } from "vitest";
import { zLink, zLinkType, zProfileUpdate } from "../lib/validations";
import { SOCIAL_PLATFORMS } from "../lib/types";

const VALID_PLATFORMS = SOCIAL_PLATFORMS.map(p => p.id);

function isValidPlatform(platform: string): boolean {
  return VALID_PLATFORMS.includes(platform as any);
}

function isValidUrl(url: string): boolean {
  try { new URL(url); return true; } catch { return false; }
}

describe("Social link validation", () => {
  it("accepts valid platform and URL", () => {
    expect(isValidPlatform("twitter")).toBe(true);
    expect(isValidUrl("https://x.com/user")).toBe(true);
    expect(isValidPlatform("github")).toBe(true);
    expect(isValidUrl("https://github.com/user")).toBe(true);
  });

  it("rejects invalid platform", () => {
    expect(isValidPlatform("unknown")).toBe(false);
    expect(isValidPlatform("")).toBe(false);
    expect(isValidPlatform("myspace")).toBe(false);
  });

  it("rejects invalid URL", () => {
    expect(isValidUrl("not-a-url")).toBe(false);
    expect(isValidUrl("")).toBe(false);
  });
});

describe("Link creation validation (zLink)", () => {
  it("accepts valid links", () => {
    const result = zLink.safeParse({
      title: "My Link",
      url: "https://example.com",
    });
    expect(result.success).toBe(true);
  });

  it("accepts header links with placeholder URL (#)", () => {
    const result = zLink.safeParse({
      title: "Section Header",
      url: "#",
      link_type: "header",
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing title", () => {
    const result = zLink.safeParse({
      url: "https://example.com",
    });
    expect(result.success).toBe(false);
  });

  it("rejects title over 100 chars", () => {
    const result = zLink.safeParse({
      title: "A".repeat(101),
      url: "https://example.com",
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid URL", () => {
    const result = zLink.safeParse({
      title: "Test",
      url: "not-a-url",
    });
    expect(result.success).toBe(false);
  });

  it("rejects URL over 500 chars", () => {
    const result = zLink.safeParse({
      title: "Test",
      url: "https://example.com/" + "a".repeat(500),
    });
    expect(result.success).toBe(false);
  });

  it("provides default icon and link_type", () => {
    const result = zLink.safeParse({
      title: "Test",
      url: "https://example.com",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.icon).toBe("🔗");
      expect(result.data.link_type).toBe("link");
    }
  });

  it("rejects empty URL", () => {
    const result = zLink.safeParse({
      title: "Test",
      url: "",
    });
    expect(result.success).toBe(false);
  });
});

describe("Link type validation (zLinkType)", () => {
  it("accepts all valid link types", () => {
    for (const linkType of ["link", "header", "embed", "countdown"]) {
      const result = zLinkType.safeParse(linkType);
      expect(result.success).toBe(true);
    }
  });

  it("rejects invalid link type", () => {
    const result = zLinkType.safeParse("video");
    expect(result.success).toBe(false);
  });

  it("accepts countdown link type", () => {
    const result = zLink.safeParse({
      title: "Launch Countdown",
      url: "#",
      link_type: "countdown",
    });
    expect(result.success).toBe(true);
  });
});

describe("Profile update validation (zProfileUpdate)", () => {
  it("accepts valid custom accent color", () => {
    const result = zProfileUpdate.safeParse({
      custom_accent: "#a78bfa",
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid accent color format", () => {
    const result = zProfileUpdate.safeParse({
      custom_accent: "red",
    });
    expect(result.success).toBe(false);
  });

  it("rejects accent color without hash", () => {
    const result = zProfileUpdate.safeParse({
      custom_accent: "a78bfa",
    });
    expect(result.success).toBe(false);
  });

  it("accepts null accent to reset color", () => {
    const result = zProfileUpdate.safeParse({
      custom_accent: null,
    });
    expect(result.success).toBe(true);
  });

  it("accepts partial updates with single fields", () => {
    const result = zProfileUpdate.safeParse({
      theme: "midnight",
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid theme", () => {
    const result = zProfileUpdate.safeParse({
      theme: "invalid_theme",
    });
    expect(result.success).toBe(false);
  });
});