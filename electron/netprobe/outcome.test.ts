import { describe, expect, it } from "vitest";
import { classifyNetError, failureOf } from "./outcome";

describe("classifyNetError", () => {
  it("recognises chromium connection reset and TLS resets", () => {
    expect(classifyNetError(new Error("net::ERR_CONNECTION_RESET"))).toBe(
      "reset",
    );
    expect(classifyNetError(new Error("net::ERR_SSL_PROTOCOL_ERROR"))).toBe(
      "reset",
    );
  });

  it("recognises DNS blocks", () => {
    expect(classifyNetError(new Error("net::ERR_NAME_NOT_RESOLVED"))).toBe(
      "dns",
    );
    expect(
      classifyNetError({
        message: "fetch failed",
        cause: { code: "ENOTFOUND" },
      }),
    ).toBe("dns");
  });

  it("recognises timeouts", () => {
    const err = new Error("aborted");
    err.name = "TimeoutError";
    expect(classifyNetError(err)).toBe("timeout");
    expect(classifyNetError(new Error("net::ERR_TIMED_OUT"))).toBe("timeout");
  });

  it("falls back to failed for unknown errors", () => {
    expect(classifyNetError(new Error("something else"))).toBe("failed");
  });
});

describe("failureOf", () => {
  it("returns null on matching status", () => {
    expect(failureOf({ status: 204, body: "" }, 204)).toBeNull();
    expect(failureOf({ status: 200, body: "" })).toBeNull();
  });

  it("preserves network failure kinds", () => {
    expect(failureOf({ error: "timeout" }, 204)).toBe("timeout");
    expect(failureOf({ error: "reset" }, 204)).toBe("reset");
    expect(failureOf({ error: "dns" }, 204)).toBe("dns");
  });

  it("marks unexpected HTTP statuses as failed", () => {
    expect(failureOf({ status: 302, body: "" }, 204)).toBe("failed");
    expect(failureOf({ status: 451, body: "" }, 204)).toBe("failed");
    expect(failureOf({ status: 503, body: "" })).toBe("failed");
  });
});
