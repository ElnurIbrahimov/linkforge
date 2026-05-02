import { describe, it, expect } from "vitest";
import { zProfileUpdate } from "../lib/validations";

const THEMES = ["midnight", "sunrise", "ocean", "forest", "noir", "cream", "glass", "aurora", "sunset-blaze", "cyberpunk"] as const;
const BUTTON_STYLES = ["rounded", "pill", "square", "outline"] as const;

describe("zProfileUpdate — theme", () => {
  it("accepts all 10 themes", () => {
    for (const theme of THEMES) {
      const r = zProfileUpdate.safeParse({ theme });
      expect(r.success, `theme "${theme}" should pass`).toBe(true);
    }
  });

  it("rejects invalid theme", () => {
    const r = zProfileUpdate.safeParse({ theme: "neon" });
    expect(r.success).toBe(false);
  });
});

describe("zProfileUpdate — button_style", () => {
  it("accepts all 4 button styles", () => {
    for (const bs of BUTTON_STYLES) {
      const r = zProfileUpdate.safeParse({ button_style: bs });
      expect(r.success, `button_style "${bs}" should pass`).toBe(true);
    }
  });

  it("rejects invalid button style", () => {
    const r = zProfileUpdate.safeParse({ button_style: "diamond" });
    expect(r.success).toBe(false);
  });
});

describe("zProfileUpdate — webhook_url", () => {
  it("accepts webhook_url with https", () => {
    const r = zProfileUpdate.safeParse({ webhook_url: "https://hooks.example.com/abc" });
    expect(r.success).toBe(true);
  });

  it("rejects webhook_url with http", () => {
    const r = zProfileUpdate.safeParse({ webhook_url: "http://hooks.example.com/abc" });
    expect(r.success).toBe(false);
  });

  it("accepts null webhook_url", () => {
    const r = zProfileUpdate.safeParse({ webhook_url: null });
    expect(r.success).toBe(true);
  });
});

describe("zProfileUpdate — custom_accent", () => {
  it("rejects custom_accent without # hex", () => {
    const r = zProfileUpdate.safeParse({ custom_accent: "a78bfa" });
    expect(r.success).toBe(false);
  });

  it("accepts custom_accent with # hex", () => {
    const r = zProfileUpdate.safeParse({ custom_accent: "#a78bfa" });
    expect(r.success).toBe(true);
  });
});

describe("zProfileUpdate — length limits", () => {
  it("rejects display_name over 75 chars", () => {
    const r = zProfileUpdate.safeParse({ display_name: "A".repeat(76) });
    expect(r.success).toBe(false);
  });

  it("rejects bio over 160 chars", () => {
    const r = zProfileUpdate.safeParse({ bio: "A".repeat(161) });
    expect(r.success).toBe(false);
  });

  it("rejects custom_css over 5000 chars", () => {
    const r = zProfileUpdate.safeParse({ custom_css: "A".repeat(5001) });
    expect(r.success).toBe(false);
  });
});