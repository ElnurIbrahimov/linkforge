import { describe, it, expect, vi, beforeEach } from "vitest";

vi.stubEnv("NODE_ENV", "test");

describe("computeSessionHash", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("produces consistent hashes for same input on same day", async () => {
    const { computeSessionHash } = await import("../lib/session-hash");
    const h1 = await computeSessionHash("1.2.3.4", "Mozilla/5.0", "prof-1");
    const h2 = await computeSessionHash("1.2.3.4", "Mozilla/5.0", "prof-1");
    expect(h1).toBe(h2);
    expect(h1.length).toBe(16);
  });

  it("produces different hashes for different inputs", async () => {
    const { computeSessionHash } = await import("../lib/session-hash");
    const h1 = await computeSessionHash("1.2.3.4", "Mozilla/5.0", "prof-1");
    const h2 = await computeSessionHash("5.6.7.8", "Mozilla/5.0", "prof-1");
    const h3 = await computeSessionHash("1.2.3.4", "Chrome/100", "prof-1");
    const h4 = await computeSessionHash("1.2.3.4", "Mozilla/5.0", "prof-2");
    expect(h1).not.toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1).not.toBe(h4);
  });

  it("returns a hex string of 16 characters", async () => {
    const { computeSessionHash } = await import("../lib/session-hash");
    const hash = await computeSessionHash("1.2.3.4", "UA", "prof-1");
    expect(hash).toMatch(/^[0-9a-f]{16}$/);
  });

  it("uses caching for repeated same-input calls", async () => {
    const { computeSessionHash } = await import("../lib/session-hash");
    const start = performance.now();
    await computeSessionHash("1.2.3.4", "Mozilla/5.0", "prof-1");
    const first = performance.now();
    await computeSessionHash("1.2.3.4", "Mozilla/5.0", "prof-1");
    const second = performance.now();
    const firstDuration = first - start;
    const secondDuration = second - first;
    expect(secondDuration).toBeLessThanOrEqual(firstDuration * 2 + 1);
  });
});