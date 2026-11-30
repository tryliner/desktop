import { describe, expect, it } from "vitest";
import { formatAgo, formatSinceMonth, matchesQuery } from "./format";

const NOW = Date.parse("2026-11-21T12:00:00Z");

describe("formatAgo", () => {
  it("says just now under a minute", () => {
    expect(formatAgo("2026-11-21T11:59:40Z", "en", "just now", NOW)).toBe(
      "just now",
    );
  });

  it("counts minutes, hours and days", () => {
    expect(formatAgo("2026-11-21T11:30:00Z", "en", "now", NOW)).toContain("30");
    expect(formatAgo("2026-11-21T09:00:00Z", "en", "now", NOW)).toContain("3");
    expect(formatAgo("2026-11-18T12:00:00Z", "en", "now", NOW)).toContain("3");
  });

  it("returns an empty text for an unreadable date", () => {
    expect(formatAgo("nope", "en", "now", NOW)).toBe("");
  });
});

describe("formatSinceMonth", () => {
  const now = new Date("2026-11-21T12:00:00Z");

  it("names only the short month inside the current year", () => {
    expect(formatSinceMonth("2026-11-05T10:00:00Z", "en", now)).toBe("Nov");
  });

  it("adds the year for earlier years", () => {
    expect(formatSinceMonth("2025-10-05T10:00:00Z", "en", now)).toBe(
      "Oct 2025",
    );
  });

  it("formats short months in Ukrainian", () => {
    expect(formatSinceMonth("2026-03-05T10:00:00Z", "uk", now)).toMatch(
      /^бер/i,
    );
  });
});

describe("matchesQuery", () => {
  const person = { id: "1", displayName: "Kira Nakamura", username: "kira" };

  it("matches the name or the username in any case", () => {
    expect(matchesQuery(person, "nakam")).toBe(true);
    expect(matchesQuery(person, "KIRA")).toBe(true);
    expect(matchesQuery(person, "  ")).toBe(true);
  });

  it("rejects what neither contains", () => {
    expect(matchesQuery(person, "zed")).toBe(false);
  });
});
