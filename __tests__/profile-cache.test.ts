import { describe, it, expect, vi, beforeEach } from "vitest";

vi.stubEnv("NODE_ENV", "test");
vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.supabase.co");
vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-key");
vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-role-key");

describe("profile-cache", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("returns null when called without slug", async () => {
    const { getProfile } = await import("../lib/profile-cache");
    const result = await getProfile();
    expect(result).toBeNull();
  });

  it("returns null when called with empty string slug", async () => {
    const { getProfile } = await import("../lib/profile-cache");
    const result = await getProfile("");
    expect(result).toBeNull();
  });

  it("invalidateProfileCache clears the cache without error", async () => {
    const { invalidateProfileCache } = await import("../lib/profile-cache");
    expect(() => invalidateProfileCache()).not.toThrow();
  });
});