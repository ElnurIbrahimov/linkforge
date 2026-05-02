import { describe, it, expect } from "vitest";
import { zLink, zLinkUpdate, zLinkPatch } from "../lib/validations";

describe("zLink", () => {
  it("accepts valid link creation (title + url)", () => {
    const r = zLink.safeParse({ title: "My Link", url: "https://example.com" });
    expect(r.success).toBe(true);
  });

  it("accepts header link with # URL", () => {
    const r = zLink.safeParse({ title: "Section", url: "#", link_type: "header" });
    expect(r.success).toBe(true);
  });

  it("accepts countdown link type", () => {
    const r = zLink.safeParse({ title: "Countdown", url: "#", link_type: "countdown" });
    expect(r.success).toBe(true);
  });

  it("accepts scheduled links with starts_at/expires_at (datetime strings)", () => {
    const r = zLink.safeParse({
      title: "Scheduled",
      url: "https://example.com",
      starts_at: "2025-01-01T00:00:00Z",
      expires_at: "2025-12-31T23:59:59Z",
    });
    expect(r.success).toBe(true);
  });

  it("defaults icon to 🔗, link_type to link, and enabled to true", () => {
    const r = zLink.safeParse({ title: "Test", url: "https://example.com" });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.icon).toBe("🔗");
      expect(r.data.link_type).toBe("link");
      expect(r.data.enabled).toBe(true);
    }
  });

  it("rejects missing title", () => {
    const r = zLink.safeParse({ url: "https://example.com" });
    expect(r.success).toBe(false);
  });

  it("rejects title over 100 chars", () => {
    const r = zLink.safeParse({ title: "A".repeat(101), url: "https://example.com" });
    expect(r.success).toBe(false);
  });

  it("rejects invalid URL", () => {
    const r = zLink.safeParse({ title: "Test", url: "not-a-url" });
    expect(r.success).toBe(false);
  });

  it("rejects URL over 500 chars", () => {
    const r = zLink.safeParse({ title: "Test", url: "https://example.com/" + "a".repeat(500) });
    expect(r.success).toBe(false);
  });
});

describe("zLinkUpdate", () => {
  it("accepts partial updates (e.g. just {enabled: false})", () => {
    const r = zLinkUpdate.safeParse({ enabled: false });
    expect(r.success).toBe(true);
  });
});

describe("zLinkPatch", () => {
  it("accepts single field update {title}", () => {
    const r = zLinkPatch.safeParse({ title: "New Title" });
    expect(r.success).toBe(true);
  });

  it("accepts single field update {enabled: false}", () => {
    const r = zLinkPatch.safeParse({ enabled: false });
    expect(r.success).toBe(true);
  });

  it("accepts multiple field update {title, url, enabled}", () => {
    const r = zLinkPatch.safeParse({
      title: "Updated",
      url: "https://new.example.com",
      enabled: false,
    });
    expect(r.success).toBe(true);
  });

  it("accepts scheduled link with starts_at/expires_at", () => {
    const r = zLinkPatch.safeParse({
      starts_at: "2025-01-01T00:00:00Z",
      expires_at: "2025-12-31T23:59:59Z",
    });
    expect(r.success).toBe(true);
  });

  it("rejects any field not in allowlist (e.g. profile_id)", () => {
    const r = zLinkPatch.safeParse({
      title: "Fake",
      profile_id: "550e8400-e29b-41d4-a716-446655440000",
    });
    expect(r.success).toBe(false);
  });

  it("rejects any field not in allowlist (e.g. id)", () => {
    const r = zLinkPatch.safeParse({
      title: "Fake",
      id: "550e8400-e29b-41d4-a716-446655440000",
    });
    expect(r.success).toBe(false);
  });

  it("rejects any field not in allowlist (e.g. created_at)", () => {
    const r = zLinkPatch.safeParse({
      title: "Fake",
      created_at: "2025-01-01T00:00:00Z",
    });
    expect(r.success).toBe(false);
  });

  it("rejects title over 100 chars", () => {
    const r = zLinkPatch.safeParse({ title: "A".repeat(101) });
    expect(r.success).toBe(false);
  });

  it("rejects URL over 500 chars", () => {
    const r = zLinkPatch.safeParse({ url: "https://example.com/" + "a".repeat(500) });
    expect(r.success).toBe(false);
  });

  it("rejects invalid URL format", () => {
    const r = zLinkPatch.safeParse({ url: "not-a-url" });
    expect(r.success).toBe(false);
  });

  it("rejects invalid link_type", () => {
    const r = zLinkPatch.safeParse({ link_type: "invalid" });
    expect(r.success).toBe(false);
  });

  it("accepts empty object (all fields optional)", () => {
    const r = zLinkPatch.safeParse({});
    expect(r.success).toBe(true);
  });
});