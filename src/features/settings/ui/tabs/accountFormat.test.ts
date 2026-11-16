import { describe, expect, it } from "vitest";
import { deviceTitle, formatAgo, formatDay } from "./accountFormat";

describe("deviceTitle", () => {
  it("names the app with its version and the os", () => {
    expect(
      deviceTitle(
        {
          os: "windows",
          client: "desktop",
          appVersion: "2.4.0",
          browser: null,
        },
        "Unknown",
      ),
    ).toBe("Windows · Liner 2.4.0");
  });

  it("names a browser", () => {
    expect(
      deviceTitle(
        { os: "macos", client: "browser", appVersion: null, browser: "Safari" },
        "Unknown",
      ),
    ).toBe("macOS · Safari");
  });

  it("falls back when nothing is known", () => {
    expect(
      deviceTitle(
        { os: null, client: null, appVersion: null, browser: null },
        "Unknown",
      ),
    ).toBe("Unknown");
  });
});

describe("formatDay", () => {
  it("drops the year inside the current one", () => {
    const now = new Date("2026-11-13T12:00:00Z");
    expect(formatDay("2026-08-12T10:00:00Z", "en", now)).toBe("August 12");
    expect(formatDay("2025-08-12T10:00:00Z", "en", now)).toBe(
      "August 12, 2025",
    );
  });
});

describe("formatAgo", () => {
  const now = Date.parse("2026-11-13T12:00:00Z");

  it("counts minutes, hours and days", () => {
    expect(formatAgo("2026-11-13T11:55:00Z", "en", now)).toBe("5 minutes ago");
    expect(formatAgo("2026-11-13T09:00:00Z", "en", now)).toBe("3 hours ago");
    expect(formatAgo("2026-11-11T12:00:00Z", "en", now)).toBe("2 days ago");
  });

  it("shows the date for anything older than a month", () => {
    expect(formatAgo("2026-08-12T12:00:00Z", "en", now)).toBe("August 12");
  });
});
