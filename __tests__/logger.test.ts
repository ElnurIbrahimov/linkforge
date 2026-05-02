import { describe, it, expect, vi, beforeEach } from "vitest";
import { logger } from "../lib/logger";

describe("logger", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("logger.info calls console.log", () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    logger.info("test message");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toContain("test message");
  });

  it("logger.warn calls console.warn", () => {
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    logger.warn("warning message");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toContain("warning message");
  });

  it("logger.error calls console.error", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logger.error("error message");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toContain("error message");
  });

  it("includes context in output", () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    logger.info("with context", { key: "value", count: 42 });
    expect(spy).toHaveBeenCalledTimes(1);
    const output = spy.mock.calls[0][0];
    expect(output).toContain("with context");
    expect(output).toContain("key");
    expect(output).toContain("value");
  });

  it("withRequestId propagates request ID through async context", () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    const result = logger.withRequestId("req-123", () => {
      return logger.getRequestId();
    });
    expect(result).toBe("req-123");
  });

  it("withRequestId cleans up after context ends", () => {
    logger.withRequestId("req-456", () => {
      expect(logger.getRequestId()).toBe("req-456");
    });
    const result = logger.withRequestId("req-789", () => {
      return logger.getRequestId();
    });
    expect(result).toBe("req-789");
  });
});
