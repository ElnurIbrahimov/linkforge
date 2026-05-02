import { describe, it, expect } from "vitest";
import { zTrackEvent } from "../lib/validations";

const UUID = "550e8400-e29b-41d4-a716-446655440000";

describe("zTrackEvent", () => {
  it("accepts valid page_view only", () => {
    const r = zTrackEvent.safeParse({ event_type: "page_view" });
    expect(r.success).toBe(true);
  });

  it("accepts valid link_click with link_id (UUID format)", () => {
    const r = zTrackEvent.safeParse({ event_type: "link_click", link_id: UUID });
    expect(r.success).toBe(true);
  });

  it("accepts email_collect with valid email", () => {
    const r = zTrackEvent.safeParse({ event_type: "email_collect", email: "user@example.com" });
    expect(r.success).toBe(true);
  });

  it("rejects invalid event_type", () => {
    const r = zTrackEvent.safeParse({ event_type: "signup" });
    expect(r.success).toBe(false);
  });

  it("rejects invalid link_id format (not UUID)", () => {
    const r = zTrackEvent.safeParse({ event_type: "link_click", link_id: "not-a-uuid" });
    expect(r.success).toBe(false);
  });

  it("accepts event without link_id (page_view)", () => {
    const r = zTrackEvent.safeParse({ event_type: "page_view" });
    expect(r.success).toBe(true);
    expect(r.data?.link_id).toBeUndefined();
  });

  it("rejects honeypot website field (any non-empty value fails)", () => {
    const r = zTrackEvent.safeParse({ event_type: "page_view", website: "bot" });
    expect(r.success).toBe(false);
  });

  it("accepts email_collect with minimal email", () => {
    const r = zTrackEvent.safeParse({ event_type: "email_collect", email: "a@b.co" });
    expect(r.success).toBe(true);
  });
});