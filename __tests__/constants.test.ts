import { describe, it, expect } from "vitest";
import {
  ACCENT_GRADIENT,
  ALLOWED_IMAGE_EXTENSIONS,
  MAX_UPLOAD_SIZE,
  RATE_LIMIT,
  RATE_WINDOW_MS,
  TOP_COUNTRIES_LIMIT,
  TOP_REFERRERS_LIMIT,
  TOP_LINKS_LIMIT,
  ANALYTICS_DAYS,
} from "../lib/constants";

describe("constants", () => {
  it("ACCENT_GRADIENT is a valid CSS gradient", () => {
    expect(ACCENT_GRADIENT).toContain("linear-gradient");
    expect(ACCENT_GRADIENT).toContain("var(--accent)");
  });

  it("ALLOWED_IMAGE_EXTENSIONS contains standard formats", () => {
    expect(ALLOWED_IMAGE_EXTENSIONS).toContain("jpg");
    expect(ALLOWED_IMAGE_EXTENSIONS).toContain("png");
    expect(ALLOWED_IMAGE_EXTENSIONS).toContain("webp");
    expect(ALLOWED_IMAGE_EXTENSIONS).not.toContain("exe");
    expect(ALLOWED_IMAGE_EXTENSIONS).not.toContain("js");
  });

  it("MAX_UPLOAD_SIZE is 5MB", () => {
    expect(MAX_UPLOAD_SIZE).toBe(5 * 1024 * 1024);
  });

  it("rate limiting values are reasonable", () => {
    expect(RATE_LIMIT).toBeGreaterThan(0);
    expect(RATE_LIMIT).toBeLessThanOrEqual(1000);
    expect(RATE_WINDOW_MS).toBeGreaterThanOrEqual(1000);
  });

  it("analytics display limits are positive", () => {
    expect(TOP_COUNTRIES_LIMIT).toBeGreaterThan(0);
    expect(TOP_REFERRERS_LIMIT).toBeGreaterThan(0);
    expect(TOP_LINKS_LIMIT).toBeGreaterThan(0);
    expect(ANALYTICS_DAYS).toBeGreaterThan(0);
  });
});
