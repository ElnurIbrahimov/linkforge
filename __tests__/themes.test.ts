import { describe, it, expect } from "vitest";
import { THEMES, getTheme } from "../lib/themes";
import { FONT_OPTIONS, SOCIAL_PLATFORMS } from "../lib/types";

describe("themes", () => {
  it("has at least 6 themes", () => {
    expect(THEMES.length).toBeGreaterThanOrEqual(6);
  });

  it("all themes have required properties", () => {
    for (const theme of THEMES) {
      expect(theme.id).toBeTruthy();
      expect(theme.name).toBeTruthy();
      expect(theme.bg).toBeTruthy();
      expect(theme.text).toBeTruthy();
      expect(theme.card).toBeTruthy();
      expect(theme.accent).toBeTruthy();
      expect(theme.border).toBeTruthy();
    }
  });

  it("all theme IDs are unique", () => {
    const ids = THEMES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("getTheme returns correct theme by ID", () => {
    expect(getTheme("midnight").name).toBe("Midnight");
    expect(getTheme("glass").name).toBe("Liquid Glass");
  });

  it("getTheme returns first theme for unknown ID", () => {
    expect(getTheme("nonexistent")).toBe(THEMES[0]);
  });

  it("has exactly 10 themes", () => {
    expect(THEMES.length).toBe(10);
  });
});

describe("constants integrity", () => {
  it("FONT_OPTIONS has unique IDs", () => {
    const ids = FONT_OPTIONS.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("SOCIAL_PLATFORMS has unique IDs", () => {
    const ids = SOCIAL_PLATFORMS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("all social platforms have non-empty labels and icons", () => {
    for (const platform of SOCIAL_PLATFORMS) {
      expect(platform.label).toBeTruthy();
      expect(platform.icon).toBeTruthy();
    }
  });
});
