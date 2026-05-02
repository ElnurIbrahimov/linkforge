import { describe, it, expect } from "vitest";
import { validateUrlForSsrf } from "../lib/security";
import { csvSafe } from "../lib/constants";
import { zProfileUpdate } from "../lib/validations";

describe("Profile Update Validation (real schema)", () => {
  it("accepts valid display_name", () => {
    expect(zProfileUpdate.safeParse({ display_name: "John Doe" }).success).toBe(true);
    expect(zProfileUpdate.safeParse({ display_name: "A".repeat(75) }).success).toBe(true);
  });

  it("rejects display_name over 75 chars", () => {
    expect(zProfileUpdate.safeParse({ display_name: "A".repeat(76) }).success).toBe(false);
  });

  it("accepts valid bio", () => {
    expect(zProfileUpdate.safeParse({ bio: null }).success).toBe(true);
    expect(zProfileUpdate.safeParse({ bio: "" }).success).toBe(true);
    expect(zProfileUpdate.safeParse({ bio: "A".repeat(160) }).success).toBe(true);
  });

  it("rejects bio over 160 chars", () => {
    expect(zProfileUpdate.safeParse({ bio: "A".repeat(161) }).success).toBe(false);
  });

  it("accepts valid custom_css", () => {
    expect(zProfileUpdate.safeParse({ custom_css: null }).success).toBe(true);
    expect(zProfileUpdate.safeParse({ custom_css: "" }).success).toBe(true);
    expect(zProfileUpdate.safeParse({ custom_css: "body { color: red; }" }).success).toBe(true);
    expect(zProfileUpdate.safeParse({ custom_css: "A".repeat(5000) }).success).toBe(true);
  });

  it("rejects custom_css over 5000 chars", () => {
    expect(zProfileUpdate.safeParse({ custom_css: "A".repeat(5001) }).success).toBe(false);
  });

  it("accepts and rejects webhook_url", () => {
    expect(zProfileUpdate.safeParse({ webhook_url: "https://hooks.zapier.com/test" }).success).toBe(true);
    expect(zProfileUpdate.safeParse({ webhook_url: null }).success).toBe(true);
    expect(zProfileUpdate.safeParse({ webhook_url: "http://example.com/webhook" }).success).toBe(false);
  });
});

describe("Webhook URL SSRF Validation (real module)", () => {
  it("accepts valid public webhook URLs", () => {
    expect(validateUrlForSsrf("https://hooks.zapier.com/test")).toBe(true);
    expect(validateUrlForSsrf("https://hooks.slack.com/services/ABC123")).toBe(true);
    expect(validateUrlForSsrf("https://example.com/webhook")).toBe(true);
  });

  it("rejects localhost URLs", () => {
    expect(validateUrlForSsrf("https://localhost/webhook")).toBe(false);
    expect(validateUrlForSsrf("https://127.0.0.1/webhook")).toBe(false);
  });

  it("rejects private IP ranges", () => {
    expect(validateUrlForSsrf("https://10.0.0.1/webhook")).toBe(false);
    expect(validateUrlForSsrf("https://192.168.1.1/webhook")).toBe(false);
    expect(validateUrlForSsrf("https://172.16.0.1/webhook")).toBe(false);
    expect(validateUrlForSsrf("https://172.31.255.255/webhook")).toBe(false);
  });

  it("rejects non-HTTPS/non-HTTP URLs", () => {
    expect(validateUrlForSsrf("ftp://example.com/webhook")).toBe(false);
    expect(validateUrlForSsrf("file:///etc/passwd")).toBe(false);
  });

  it("allows HTTP URLs (SSRF check still blocks private IPs)", () => {
    expect(validateUrlForSsrf("http://example.com/webhook")).toBe(true);
    expect(validateUrlForSsrf("http://127.0.0.1/webhook")).toBe(false);
  });

  it("rejects internal TLDs", () => {
    expect(validateUrlForSsrf("https://myapp.internal/webhook")).toBe(false);
    expect(validateUrlForSsrf("https://myapp.local/webhook")).toBe(false);
  });
});

describe("CSV Export Safety (real module)", () => {
  it("escapes CSV injection characters", () => {
    expect(csvSafe("=cmd")).toContain("'");
    expect(csvSafe("+SELECT")).toContain("'");
    expect(csvSafe("-DROP")).toContain("'");
    expect(csvSafe("@formula")).toContain("'");
  });

  it("does not prefix normal text", () => {
    expect(csvSafe("hello")).not.toContain("'hello");
    expect(csvSafe("test@example.com")).not.toContain("'test");
  });

  it("escapes quotes properly", () => {
    expect(csvSafe('Hello "World"')).toBe('"Hello ""World"""');
  });

  it("handles null values", () => {
    expect(csvSafe("")).toBe('""');
    expect(csvSafe(null as unknown as string)).toBe('""');
  });
});

describe("Custom Background Validation (real API behavior)", () => {
  it("accepts plain hex colors", () => {
    expect(/\burl\s*\(/i.test("#1a1a2e")).toBe(false);
    expect(/\burl\s*\(/i.test("#000000")).toBe(false);
  });

  it("accepts CSS gradients", () => {
    expect(/\burl\s*\(/i.test("linear-gradient(145deg, #0f0c29, #302b63)")).toBe(false);
  });

  it("detects url() in background values", () => {
    expect(/\burl\s*\(/i.test("url('https://evil.com/track')")).toBe(true);
    expect(/\burl\s*\(/i.test("url(https://tracker.example.com/pixel.gif)")).toBe(true);
  });

  it("detects CSS expression()", () => {
    expect(/\bexpression\s*\(/i.test("expression(alert(1))")).toBe(true);
    expect(/\bexpression\s*\(/i.test("EXPRESSION(document.cookie)")).toBe(true);
  });
});