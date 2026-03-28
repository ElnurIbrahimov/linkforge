import { describe, it, expect } from "vitest";
import { getDeviceType, getBrowser } from "../lib/analytics";

describe("getDeviceType", () => {
  it("detects mobile devices", () => {
    expect(getDeviceType("Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X)")).toBe("mobile");
    expect(getDeviceType("Mozilla/5.0 (Linux; Android 13)")).toBe("mobile");
  });

  it("detects tablets", () => {
    expect(getDeviceType("Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X)")).toBe("tablet");
  });

  it("detects desktop", () => {
    expect(getDeviceType("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36")).toBe("desktop");
    expect(getDeviceType("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)")).toBe("desktop");
  });

  it("defaults to desktop for unknown", () => {
    expect(getDeviceType("")).toBe("desktop");
    expect(getDeviceType("curl/7.68.0")).toBe("desktop");
  });
});

describe("getBrowser", () => {
  it("detects Chrome", () => {
    expect(getBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")).toBe("Chrome");
  });

  it("detects Firefox", () => {
    expect(getBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0")).toBe("Firefox");
  });

  it("detects Safari", () => {
    expect(getBrowser("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15")).toBe("Safari");
  });

  it("detects Edge", () => {
    expect(getBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0")).toBe("Edge");
  });

  it("returns Other for unknown", () => {
    expect(getBrowser("curl/7.68.0")).toBe("Other");
    expect(getBrowser("")).toBe("Other");
  });
});
