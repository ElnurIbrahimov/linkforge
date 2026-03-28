import { describe, it, expect } from "vitest";
import { THEMES, getTheme } from "../lib/themes";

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
});
