import { describe, it, expect } from "vitest";
import { isValidIp, validateUrlForSsrf, isLocalhost } from "../lib/security";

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

describe("validateUrlForSsrf", () => {
  it("accepts valid public URLs", () => {
    expect(validateUrlForSsrf("https://example.com")).toBe(true);
    expect(validateUrlForSsrf("https://api.zapier.com/hooks/abc")).toBe(true);
    expect(validateUrlForSsrf("https://hooks.slack.com/services/123")).toBe(true);
  });

  it("rejects localhost", () => {
    expect(validateUrlForSsrf("https://localhost/path")).toBe(false);
    expect(validateUrlForSsrf("https://127.0.0.1/path")).toBe(false);
    expect(validateUrlForSsrf("https://127.0.0.1:8080/path")).toBe(false);
  });

  it("rejects IPv6 localhost", () => {
    expect(validateUrlForSsrf("https://[::1]/path")).toBe(false);
  });

  it("rejects private IPv4 ranges (10.0.0.0/8)", () => {
    expect(validateUrlForSsrf("https://10.0.0.1/path")).toBe(false);
    expect(validateUrlForSsrf("https://10.255.255.255/path")).toBe(false);
  });

  it("rejects private IPv4 ranges (172.16.0.0/12)", () => {
    expect(validateUrlForSsrf("https://172.16.0.1/path")).toBe(false);
    expect(validateUrlForSsrf("https://172.20.0.1/path")).toBe(false);
    expect(validateUrlForSsrf("https://172.31.255.255/path")).toBe(false);
  });

  it("rejects private IPv4 ranges (192.168.0.0/16)", () => {
    expect(validateUrlForSsrf("https://192.168.0.1/path")).toBe(false);
    expect(validateUrlForSsrf("https://192.168.255.255/path")).toBe(false);
  });

  it("rejects Docker default bridge (172.17.x.x)", () => {
    expect(validateUrlForSsrf("https://172.17.0.1/path")).toBe(false);
    expect(validateUrlForSsrf("https://172.17.0.5/path")).toBe(false);
  });

  it("rejects link-local addresses (169.254.x.x)", () => {
    expect(validateUrlForSsrf("https://169.254.0.1/path")).toBe(false);
  });

  it("rejects internal TLDs", () => {
    expect(validateUrlForSsrf("https://service.internal/path")).toBe(false);
    expect(validateUrlForSsrf("https://service.local/path")).toBe(false);
  });

  it("rejects 0.0.0.0", () => {
    expect(validateUrlForSsrf("https://0.0.0.0/path")).toBe(false);
  });

  it("rejects invalid URLs", () => {
    expect(validateUrlForSsrf("not-a-url")).toBe(false);
    expect(validateUrlForSsrf("")).toBe(false);
  });

  it("rejects non-HTTP protocols for SSRF purposes", () => {
    expect(validateUrlForSsrf("ftp://example.com")).toBe(false);
    expect(validateUrlForSsrf("file:///etc/passwd")).toBe(false);
  });
});

describe("isLocalhost", () => {
  it("detects localhost variants", () => {
    expect(isLocalhost("localhost")).toBe(true);
    expect(isLocalhost("127.0.0.1")).toBe(true);
    expect(isLocalhost("127.0.0.2")).toBe(true);
    expect(isLocalhost("0.0.0.0")).toBe(true);
  });

  it("detects IPv6 localhost", () => {
    expect(isLocalhost("::1")).toBe(true);
  });

  it("detects link-local addresses", () => {
    expect(isLocalhost("169.254.1.1")).toBe(true);
    expect(isLocalhost("fe80::1")).toBe(true);
  });

  it("allows public IPs", () => {
    expect(isLocalhost("8.8.8.8")).toBe(false);
    expect(isLocalhost("example.com")).toBe(false);
  });
});
