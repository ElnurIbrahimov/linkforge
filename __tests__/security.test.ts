import { describe, it, expect } from "vitest";
import { sanitizeText, isValidIp } from "../lib/security";

describe("sanitizeText", () => {
  it("strips HTML tags", () => {
    expect(sanitizeText("<script>alert(1)</script>Hello")).toBe("alert(1)Hello");
    expect(sanitizeText("<b>bold</b> text")).toBe("bold text");
    expect(sanitizeText("<img src=x onerror=alert(1)>")).toBe("");
  });

  it("escapes ampersands and quotes", () => {
    expect(sanitizeText('A & B "quoted"')).toBe("A &amp; B &quot;quoted&quot;");
  });

  it("trims whitespace", () => {
    expect(sanitizeText("  hello  ")).toBe("hello");
  });

  it("caps length at maxLength", () => {
    const long = "a".repeat(1000);
    expect(sanitizeText(long, 100)).toHaveLength(100);
    expect(sanitizeText(long)).toHaveLength(500); // default
  });

  it("handles empty string", () => {
    expect(sanitizeText("")).toBe("");
  });
});

describe("isValidIp", () => {
  it("accepts valid IPv4 addresses", () => {
    expect(isValidIp("192.168.1.1")).toBe(true);
    expect(isValidIp("10.0.0.1")).toBe(true);
    expect(isValidIp("255.255.255.255")).toBe(true);
    expect(isValidIp("0.0.0.0")).toBe(true);
  });

  it("rejects invalid IPv4 addresses", () => {
    expect(isValidIp("256.1.1.1")).toBe(false);
    expect(isValidIp("1.2.3")).toBe(false);
    expect(isValidIp("1.2.3.4.5")).toBe(false);
    expect(isValidIp("")).toBe(false);
    expect(isValidIp("abc")).toBe(false);
  });

  it("accepts valid IPv6 addresses", () => {
    expect(isValidIp("::1")).toBe(true);
    expect(isValidIp("2001:db8::1")).toBe(true);
    expect(isValidIp("fe80::1")).toBe(true);
  });

  it("rejects invalid IPv6 addresses", () => {
    expect(isValidIp("not:an:ip:but:has:colons:and:letters:g")).toBe(false);
    expect(isValidIp("12345")).toBe(false);
  });
});
