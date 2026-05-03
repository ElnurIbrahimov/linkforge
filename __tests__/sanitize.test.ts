import { describe, it, expect } from "vitest";
import { sanitizeCSS, validateGAId, validateFBPixelId, validateLinkUrl, SAFE_CSS_PROPERTIES } from "../lib/sanitize";

describe("sanitizeCSS whitelist parser", () => {
  it("allows safe CSS properties", () => {
    const input = "body { color: red; font-size: 14px; margin: 10px; }";
    const result = sanitizeCSS(input);
    expect(result).toContain("color: red");
    expect(result).toContain("font-size: 14px");
    expect(result).toContain("margin: 10px");
  });

  it("strips unsafe CSS properties", () => {
    const input = "body { behavior: url(evil.htc); color: red; }";
    const result = sanitizeCSS(input);
    expect(result).not.toContain("behavior");
    expect(result).toContain("color: red");
  });

  it("strips -moz-binding", () => {
    const input = "div { -moz-binding: url(evil); color: red; }";
    const result = sanitizeCSS(input);
    expect(result).not.toContain("-moz-binding");
    expect(result).toContain("color: red");
  });

  it("strips url() values pointing to external resources", () => {
    const input = "div { background: url(https://evil.com/?data=secret); color: red; }";
    const result = sanitizeCSS(input);
    expect(result).not.toContain("evil.com");
    expect(result).toContain("color: red");
  });

  it("allows url() for safe data image URIs in background-image", () => {
    const input = "div { background-image: url(data:image/png;base64,abc); }";
    const result = sanitizeCSS(input);
    expect(result).toContain("background-image");
  });

  it("blocks url() for unsafe data URIs in background-image", () => {
    const input = "div { background-image: url(data:text/html,<script>alert(1)</script>); }";
    const result = sanitizeCSS(input);
    expect(result).not.toContain("background-image");
  });

  it("allows gradient functions", () => {
    const input = "div { background: linear-gradient(to right, red, blue); }";
    const result = sanitizeCSS(input);
    expect(result).toContain("linear-gradient");
  });

  it("strips @import and @charset", () => {
    expect(sanitizeCSS("@import url('evil.css'); body { color: red }")).not.toContain("@import");
    expect(sanitizeCSS("@charset 'UTF-7'; body { color: red }")).not.toContain("@charset");
  });

  it("strips expression()", () => {
    const result = sanitizeCSS("div { width: expression(alert(1)); color: red; }");
    expect(result).not.toContain("expression");
    expect(result).toContain("color: red");
  });

  it("strips javascript: in url()", () => {
    const result = sanitizeCSS("div { background: url(javascript:alert(1)); color: red; }");
    expect(result).not.toContain("javascript");
    expect(result).toContain("color: red");
  });

  it("preserves safe CSS with special characters", () => {
    const css = "body { font-family: 'Helvetica Neue', sans-serif; }";
    expect(sanitizeCSS(css)).toContain("Helvetica Neue");
  });

  it("handles empty input", () => {
    expect(sanitizeCSS("")).toBe("");
  });

  it("handles unparseable CSS gracefully", () => {
    expect(() => sanitizeCSS("{{{broken")).not.toThrow();
    expect(sanitizeCSS("{{{broken").length).toBeLessThanOrEqual("{{{broken".length);
  });

  it("strips input attribute selectors (keylogging)", () => {
    expect(sanitizeCSS("input[value^='a'] { color: red; }")).not.toContain("input[");
  });

  it("strips HTML tags from CSS", () => {
    expect(sanitizeCSS("body { color: red } <script>alert(1)</script>")).not.toContain("<script");
  });

  it("blocks unknown properties", () => {
    const input = "div { unknown-prop: value; color: red; }";
    const result = sanitizeCSS(input);
    expect(result).not.toContain("unknown-prop");
    expect(result).toContain("color: red");
  });

  it("strips animation properties (clickjacking)", () => {
    const input = "div { animation: fadeIn 1s ease; color: red; }";
    const result = sanitizeCSS(input);
    expect(result).not.toContain("animation");
    expect(result).toContain("color: red");
  });

  it("handles very long input", () => {
    const longCSS = "body { color: red; } ".repeat(1000);
    expect(() => sanitizeCSS(longCSS)).not.toThrow();
  });

  it("handles script injection in CSS", () => {
    expect(sanitizeCSS("body { color: red; }</style><script>alert(1)</script>")).not.toContain("<script");
  });
});

describe("validateGAId", () => {
  it("accepts valid GA4 IDs", () => {
    expect(validateGAId("G-ABC123DEF")).toBe("G-ABC123DEF");
    expect(validateGAId("G-12345")).toBe("G-12345");
  });

  it("rejects invalid IDs", () => {
    expect(validateGAId("'); alert(1); //")).toBeNull();
    expect(validateGAId("UA-12345-1")).toBeNull();
    expect(validateGAId("not-a-ga-id")).toBeNull();
    expect(validateGAId("")).toBeNull();
    expect(validateGAId(null)).toBeNull();
  });
});

describe("validateFBPixelId", () => {
  it("accepts valid numeric IDs", () => {
    expect(validateFBPixelId("123456789")).toBe("123456789");
    expect(validateFBPixelId("1234567890123456")).toBe("1234567890123456");
  });

  it("rejects non-numeric IDs", () => {
    expect(validateFBPixelId("abc123")).toBeNull();
    expect(validateFBPixelId("'); alert(1);//")).toBeNull();
    expect(validateFBPixelId("")).toBeNull();
    expect(validateFBPixelId(null)).toBeNull();
  });
});

describe("validateLinkUrl", () => {
  it("accepts http and https URLs", () => {
    expect(validateLinkUrl("https://example.com")).toBe(true);
    expect(validateLinkUrl("http://example.com")).toBe(true);
    expect(validateLinkUrl("https://example.com/path?q=1")).toBe(true);
  });

  it("accepts mailto and tel", () => {
    expect(validateLinkUrl("mailto:test@example.com")).toBe(true);
    expect(validateLinkUrl("tel:+1234567890")).toBe(true);
  });

  it("rejects javascript protocol", () => {
    expect(validateLinkUrl("javascript:alert(1)")).toBe(false);
  });

  it("rejects data protocol", () => {
    expect(validateLinkUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
  });

  it("rejects invalid URLs", () => {
    expect(validateLinkUrl("not-a-url")).toBe(false);
    expect(validateLinkUrl("")).toBe(false);
  });
});

describe("sanitizeCSS edge cases", () => {
  it("handles nested injection attempts", () => {
    expect(sanitizeCSS("body { background: url(javas\ncript:alert(1)) }")).not.toContain("javascript");
  });

  it("handles very long input", () => {
    const longCSS = "body { color: red; } ".repeat(1000);
    expect(() => sanitizeCSS(longCSS)).not.toThrow();
  });
});

describe("validateLinkUrl edge cases", () => {
  it("rejects ftp protocol", () => {
    expect(validateLinkUrl("ftp://files.example.com")).toBe(false);
  });

  it("rejects file protocol", () => {
    expect(validateLinkUrl("file:///etc/passwd")).toBe(false);
  });

  it("accepts URLs with fragments", () => {
    expect(validateLinkUrl("https://example.com#section")).toBe(true);
  });

  it("accepts URLs with ports", () => {
    expect(validateLinkUrl("https://example.com:8080/path")).toBe(true);
  });

  it("rejects blob protocol", () => {
    expect(validateLinkUrl("blob:https://example.com/uuid")).toBe(false);
  });
});

describe("sanitizeCSS clickjacking protection", () => {
  it("strips clip-path", () => {
    const input = "div { clip-path: inset(50%); color: red; }";
    const result = sanitizeCSS(input);
    expect(result).not.toContain("clip-path");
    expect(result).toContain("color: red");
  });

  it("strips filter", () => {
    const input = "div { filter: blur(5px); color: red; }";
    const result = sanitizeCSS(input);
    expect(result).not.toContain("filter");
    expect(result).toContain("color: red");
  });

  it("strips backdrop-filter", () => {
    const input = "div { backdrop-filter: blur(10px); color: red; }";
    const result = sanitizeCSS(input);
    expect(result).not.toContain("backdrop-filter");
    expect(result).toContain("color: red");
  });

  it("strips transform", () => {
    const input = "div { transform: translateX(100px); color: red; }";
    const result = sanitizeCSS(input);
    expect(result).not.toContain("transform");
    expect(result).toContain("color: red");
  });

  it("strips animation", () => {
    const input = "div { animation: slideIn 1s; color: red; }";
    const result = sanitizeCSS(input);
    expect(result).not.toContain("animation");
    expect(result).toContain("color: red");
  });

  it("strips mix-blend-mode", () => {
    const input = "div { mix-blend-mode: multiply; color: red; }";
    const result = sanitizeCSS(input);
    expect(result).not.toContain("mix-blend-mode");
    expect(result).toContain("color: red");
  });

  it("preserves transition properties", () => {
    const input = "div { transition: all 0.3s ease; transition-duration: 0.5s; color: red; }";
    const result = sanitizeCSS(input);
    expect(result).toContain("transition: all 0.3s ease");
    expect(result).toContain("transition-duration: 0.5s");
    expect(result).toContain("color: red");
  });
});
