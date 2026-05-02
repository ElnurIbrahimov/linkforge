import { describe, it, expect } from "vitest";
import { computeATE, buildOutcomeRecords, ATEResult } from "../lib/causal/ate";

describe("computeATE", () => {
  it("returns zero when no treated records", () => {
    const result = computeATE([], []);
    expect(result.ate).toBe(0);
    expect(result.confoundedness_score).toBe(0);
  });

  it("returns zero when no control records", () => {
    const treated = buildOutcomeRecords("link-1", 5, 10, "mobile", "US", 14).treated;
    const result = computeATE(treated, []);
    expect(result.ate).toBe(0);
    expect(result.confoundedness_score).toBe(0);
  });

  it("computes ATE with valid treated and control", () => {
    const { treated, control } = buildOutcomeRecords("link-1", 10, 50, "desktop", "DE", 9);
    const result = computeATE(treated, control);
    expect(typeof result.ate).toBe("number");
    expect(result.ci_lower).toBeLessThanOrEqual(result.ate);
    expect(result.ci_upper).toBeGreaterThanOrEqual(result.ate);
    expect(result.p_value).toBeGreaterThanOrEqual(0);
    expect(result.p_value).toBeLessThanOrEqual(1);
    expect(result.control_sample_size).toBe(control.length);
    expect(result.treatment_sample_size).toBe(treated.length);
  });

  it("computes ATE with enough data for bootstrap", () => {
    const { treated, control } = buildOutcomeRecords("link-1", 50, 200, "mobile", "FR", 18);
    const result = computeATE(treated, control);
    expect(typeof result.ate).toBe("number");
    expect(result.confoundedness_score).toBeGreaterThanOrEqual(0);
    expect(result.confoundedness_score).toBeLessThanOrEqual(1);
  });

  it("ci_lower <= ate <= ci_upper", () => {
    const { treated, control } = buildOutcomeRecords("link-1", 30, 100, "desktop", "JP", 12);
    const result = computeATE(treated, control, 200, 0.95);
    expect(result.ci_lower).toBeLessThanOrEqual(result.ate);
    expect(result.ci_upper).toBeGreaterThanOrEqual(result.ate);
  });

  it("p_value is between 0 and 1", () => {
    const { treated, control } = buildOutcomeRecords("link-1", 20, 80, "tablet", "GB", 15);
    const result = computeATE(treated, control);
    expect(result.p_value).toBeGreaterThanOrEqual(0);
    expect(result.p_value).toBeLessThanOrEqual(1);
  });
});

describe("buildOutcomeRecords", () => {
  it("creates no records when clicks > views", () => {
    const { treated, control } = buildOutcomeRecords("link-x", 100, 50, "mobile", "US", 10);
    expect(treated.length).toBe(50);
    expect(control.length).toBe(0);
  });

  it("creates treated and control records when views > clicks", () => {
    const { treated, control } = buildOutcomeRecords("link-x", 8, 20, "mobile", "US", 10);
    expect(treated.length).toBe(8);
    expect(control.length).toBe(12);
  });

  it("creates zero records when clicks=0 and views=0", () => {
    const { treated, control } = buildOutcomeRecords("link-x", 0, 0, "mobile", "US", 10);
    expect(treated.length).toBe(0);
    expect(control.length).toBe(0);
  });

  it("uses provided covariates in records", () => {
    const { treated, control } = buildOutcomeRecords("link-y", 5, 20, "desktop", "AU", 22);
    expect(treated[0].covariates.device_type).toBe("desktop");
    expect(treated[0].covariates.country).toBe("AU");
    expect(treated[0].covariates.hour).toBe(22);
    expect(treated[0].covariates.link_id).toBe("link-y");
  });

  it("treated records have treatment=1, converted=true", () => {
    const { treated } = buildOutcomeRecords("link-z", 3, 15, "tablet", "CA", 8);
    for (const r of treated) {
      expect(r.treatment).toBe(1);
      expect(r.converted).toBe(true);
      expect(r.link_id).toBe("link-z");
    }
  });

  it("control records have treatment=0, converted=false", () => {
    const { control } = buildOutcomeRecords("link-z", 3, 15, "tablet", "CA", 8);
    for (const r of control) {
      expect(r.treatment).toBe(0);
      expect(r.converted).toBe(false);
      expect(r.link_id).toBe("link-z");
    }
  });
});