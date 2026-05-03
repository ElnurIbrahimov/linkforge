import { describe, it, expect } from "vitest";

describe("env module", () => {
  it("exports getEnv and getOptionalEnv", async () => {
    const mod = await import("../lib/env");
    expect(typeof mod.getEnv).toBe("function");
    expect(typeof mod.getOptionalEnv).toBe("function");
  });

  it("getEnv throws for unknown key", async () => {
    const mod = await import("../lib/env");
    expect(() => (mod.getEnv as any)("NONEXISTENT")).toThrow();
  });

  it("getOptionalEnv returns undefined for missing var", async () => {
    const mod = await import("../lib/env");
    expect(mod.getOptionalEnv("SOME_UNDEFINED_VAR")).toBeUndefined();
  });
});
