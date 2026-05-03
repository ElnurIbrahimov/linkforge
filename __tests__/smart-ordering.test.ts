import { describe, it, expect } from "vitest";
import { thompsonSample, thompsonSort } from "@/lib/smart-ordering";
import { buildSegmentKey } from "@/lib/context-key";

describe("buildSegmentKey", () => {
  it("builds a key from device, country, and time of day", () => {
    expect(buildSegmentKey("mobile", "US", 9)).toBe("mobile|US|morning");
    expect(buildSegmentKey("desktop", "GB", 14)).toBe("desktop|GB|afternoon");
    expect(buildSegmentKey("tablet", "JP", 20)).toBe("tablet|JP|evening");
    expect(buildSegmentKey("mobile", "DE", 3)).toBe("mobile|DE|night");
  });

  it("uses wildcard for null country", () => {
    expect(buildSegmentKey("mobile", null, 10)).toBe("mobile|*|morning");
  });

  it("handles all time-of-day boundaries", () => {
    expect(buildSegmentKey("mobile", "US", 6)).toBe("mobile|US|morning");
    expect(buildSegmentKey("mobile", "US", 11)).toBe("mobile|US|morning");
    expect(buildSegmentKey("mobile", "US", 12)).toBe("mobile|US|afternoon");
    expect(buildSegmentKey("mobile", "US", 17)).toBe("mobile|US|afternoon");
    expect(buildSegmentKey("mobile", "US", 18)).toBe("mobile|US|evening");
    expect(buildSegmentKey("mobile", "US", 23)).toBe("mobile|US|evening");
    expect(buildSegmentKey("mobile", "US", 0)).toBe("mobile|US|night");
    expect(buildSegmentKey("mobile", "US", 5)).toBe("mobile|US|night");
  });

  it("handles wildcard device type", () => {
    expect(buildSegmentKey("*", "US", 10)).toBe("*|US|morning");
  });

  it("produces consistent segment keys for same inputs", () => {
    const key1 = buildSegmentKey("desktop", "US", 14);
    const key2 = buildSegmentKey("desktop", "US", 14);
    expect(key1).toBe(key2);
  });

  it("produces different segment keys for different times", () => {
    const morning = buildSegmentKey("mobile", "US", 9);
    const evening = buildSegmentKey("mobile", "US", 21);
    expect(morning).not.toBe(evening);
  });

  it("produces different segment keys for different devices", () => {
    const mobile = buildSegmentKey("mobile", "US", 10);
    const desktop = buildSegmentKey("desktop", "US", 10);
    expect(mobile).not.toBe(desktop);
  });

  it("produces different segment keys for different countries", () => {
    const us = buildSegmentKey("mobile", "US", 10);
    const uk = buildSegmentKey("mobile", "GB", 10);
    expect(us).not.toBe(uk);
  });
});

describe("thompsonSample", () => {
  it("produces values between 0 and 1", () => {
    for (let i = 0; i < 100; i++) {
      const sample = thompsonSample(10, 10);
      expect(sample).toBeGreaterThan(0);
      expect(sample).toBeLessThan(1);
    }
  });

  it("produces mean close to alpha/(alpha+beta) for large samples", () => {
    const samples = Array.from({ length: 1000 }, () => thompsonSample(5, 15));
    const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
    expect(mean).toBeGreaterThan(0.2);
    expect(mean).toBeLessThan(0.35);
  });

  it("handles edge cases with small alpha/beta", () => {
    const sample = thompsonSample(0.5, 0.5);
    expect(sample).toBeGreaterThan(0);
    expect(sample).toBeLessThan(1);
  });

  it("is non-deterministic", () => {
    const samples = Array.from({ length: 10 }, () => thompsonSample(5, 5));
    const uniqueSamples = new Set(samples);
    expect(uniqueSamples.size).toBeGreaterThan(1);
  });
});

describe("thompsonSort", () => {
  it("sorts links by sampled Thompson values", () => {
    interface TestLink {
      id: string;
      alpha: number;
      beta: number;
    }

    const links: TestLink[] = [
      { id: "a", alpha: 10, beta: 10 },
      { id: "b", alpha: 20, beta: 10 },
      { id: "c", alpha: 5, beta: 15 },
    ];

    const sorted = thompsonSort(links);
    expect(sorted).toHaveLength(3);
    expect(sorted.map(l => l.id)).toEqual(expect.arrayContaining(["a", "b", "c"]));
  });

  it("exploration: sorts are not always the same", () => {
    interface TestLink {
      id: string;
      alpha: number;
      beta: number;
    }

    const links: TestLink[] = [
      { id: "a", alpha: 10, beta: 10 },
      { id: "b", alpha: 15, beta: 10 },
      { id: "c", alpha: 20, beta: 10 },
    ];

    const results = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const sorted = thompsonSort(links);
      results.add(sorted.map(l => l.id).join(","));
    }
    expect(results.size).toBeGreaterThan(1);
  });

  it("exploitation: higher alpha/beta links appear first more often", () => {
    interface TestLink {
      id: string;
      alpha: number;
      beta: number;
    }

    const links: TestLink[] = [
      { id: "low", alpha: 5, beta: 10 },
      { id: "high", alpha: 50, beta: 50 },
    ];

    let highFirstCount = 0;
    for (let i = 0; i < 100; i++) {
      const sorted = thompsonSort(links);
      if (sorted[0].id === "high") highFirstCount++;
    }
    expect(highFirstCount).toBeGreaterThan(70);
  });

  it("with identical alpha/beta, sort is not always the same due to sampling", () => {
    interface TestLink {
      id: string;
      alpha: number;
      beta: number;
    }

    const links: TestLink[] = [
      { id: "a", alpha: 50, beta: 50 },
      { id: "b", alpha: 50, beta: 50 },
      { id: "c", alpha: 50, beta: 50 },
    ];

    const results = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const sorted = thompsonSort(links);
      results.add(sorted.map(l => l.id).join(","));
    }
    expect(results.size).toBeGreaterThan(1);
  });

  it("returns a new array without mutating original", () => {
    interface TestLink {
      id: string;
      alpha: number;
      beta: number;
    }

    const original = [
      { id: "a", alpha: 10, beta: 10 },
      { id: "b", alpha: 20, beta: 10 },
    ];
    const originalCopy = [...original];

    thompsonSort(original);

    expect(original[0].id).toBe(originalCopy[0].id);
    expect(original[1].id).toBe(originalCopy[1].id);
  });
});