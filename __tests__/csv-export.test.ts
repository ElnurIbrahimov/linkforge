import { describe, it, expect } from "vitest";
import { csvSafe } from "../lib/constants";

describe("csvSafe", () => {
  it("escapes double quotes", () => {
    expect(csvSafe('Hello "World"')).toBe('"Hello ""World"""');
  });

  it("prefixes formula characters to prevent CSV injection", () => {
    expect(csvSafe("=SUM(A1:A10)")).toContain("'");
    expect(csvSafe("=SUM(A1:A10)")).toContain("=SUM");
    expect(csvSafe("+cmd")).toContain("'+cmd");
    expect(csvSafe("-DROP")).toContain("'-DROP");
    expect(csvSafe("@formula")).toContain("'@formula");
    expect(csvSafe("\ttab")).toContain("'\ttab");
  });

  it("does not prefix normal text", () => {
    expect(csvSafe("hello")).toBe('"hello"');
    expect(csvSafe("normal text")).toBe('"normal text"');
  });

  it("handles empty and null-like inputs", () => {
    expect(csvSafe("")).toBe('""');
    expect(csvSafe(null as unknown as string)).toBe('""');
    expect(csvSafe(undefined as unknown as string)).toBe('""');
  });

  it("wraps values in double quotes", () => {
    const result = csvSafe("test");
    expect(result.startsWith('"')).toBe(true);
    expect(result.endsWith('"')).toBe(true);
  });
});