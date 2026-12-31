import { describe, expect, it } from "vitest";
import {
  formatHistoryDuration,
  formatHistoryGroupLabel,
  formatListenedTime,
  groupHistoryByDate,
  type ListeningHistoryEntry,
} from "./groupHistoryByDate";

function makeEntry(id: string, localDate: Date): ListeningHistoryEntry {
  return {
    id,
    listenedAt: localDate.toISOString(),
    track: {
      id: `track-${id}`,
      title: `Track ${id}`,
      artists: "Artist",
      coverUrl: "",
      durationMs: 180_000,
      playCount: 0,
    },
  };
}

describe("groupHistoryByDate", () => {
  it("groups entries into today, yesterday, and older local dates preserving order", () => {
    const now = new Date(2026, 4, 15, 18, 30, 0);
    const entries = [
      makeEntry("1", new Date(2026, 4, 15, 17, 10, 0)),
      makeEntry("2", new Date(2026, 4, 15, 9, 5, 0)),
      makeEntry("3", new Date(2026, 4, 14, 22, 0, 0)),
      makeEntry("4", new Date(2026, 4, 10, 14, 0, 0)),
      makeEntry("5", new Date(2025, 11, 20, 11, 0, 0)),
    ];

    const groups = groupHistoryByDate(entries, now);

    expect(groups.map((g) => ({ key: g.key, kind: g.kind }))).toEqual([
      { key: "2026-05-15", kind: "today" },
      { key: "2026-05-14", kind: "yesterday" },
      { key: "2026-05-10", kind: "date" },
      { key: "2025-12-20", kind: "date" },
    ]);
    expect(groups[0].entries.map((e) => e.id)).toEqual(["1", "2"]);
    expect(groups[1].entries.map((e) => e.id)).toEqual(["3"]);
  });

  it("handles year boundary when yesterday is December 31", () => {
    const now = new Date(2026, 0, 1, 10, 0, 0);
    const entries = [
      makeEntry("1", new Date(2026, 0, 1, 8, 0, 0)),
      makeEntry("2", new Date(2025, 11, 31, 23, 55, 0)),
    ];

    const groups = groupHistoryByDate(entries, now);

    expect(groups.map((g) => g.kind)).toEqual(["today", "yesterday"]);
    expect(groups[1].key).toBe("2025-12-31");
  });

  it("returns empty array for empty input and skips invalid timestamps", () => {
    expect(groupHistoryByDate([])).toEqual([]);

    const now = new Date(2026, 4, 15, 12, 0, 0);
    const valid = makeEntry("ok", new Date(2026, 4, 15, 11, 0, 0));
    const broken: ListeningHistoryEntry = {
      ...valid,
      id: "bad",
      listenedAt: "not-a-date",
    };

    const groups = groupHistoryByDate([broken, valid], now);
    expect(groups).toHaveLength(1);
    expect(groups[0].entries.map((e) => e.id)).toEqual(["ok"]);
  });
});

describe("formatHistoryGroupLabel", () => {
  const labels = { today: "Today", yesterday: "Yesterday" };
  const now = new Date(2026, 4, 15, 12, 0, 0);

  it("uses provided labels for today and yesterday", () => {
    const groups = groupHistoryByDate(
      [
        makeEntry("1", new Date(2026, 4, 15, 11, 0, 0)),
        makeEntry("2", new Date(2026, 4, 14, 11, 0, 0)),
      ],
      now,
    );

    expect(formatHistoryGroupLabel(groups[0], labels, "en", now)).toBe("Today");
    expect(formatHistoryGroupLabel(groups[1], labels, "en", now)).toBe(
      "Yesterday",
    );
  });

  it("omits year for dates in the current year and includes year for earlier years", () => {
    const groups = groupHistoryByDate(
      [
        makeEntry("1", new Date(2026, 2, 8, 12, 0, 0)),
        makeEntry("2", new Date(2025, 10, 3, 12, 0, 0)),
      ],
      now,
    );

    expect(formatHistoryGroupLabel(groups[0], labels, "en-US", now)).toBe(
      "March 8",
    );
    expect(formatHistoryGroupLabel(groups[1], labels, "en-US", now)).toBe(
      "November 3, 2025",
    );
  });
});

describe("formatListenedTime & formatHistoryDuration", () => {
  it("formats valid timestamps and returns undefined for invalid values", () => {
    expect(formatListenedTime("invalid", "en-US")).toBeUndefined();
    const formatted = formatListenedTime(
      new Date(2026, 4, 15, 14, 5, 0).toISOString(),
      "en-US",
    );
    expect(formatted).toContain("05");
  });

  it("formats track durations in m:ss and h:mm:ss", () => {
    expect(formatHistoryDuration(undefined)).toBeUndefined();
    expect(formatHistoryDuration(0)).toBeUndefined();
    expect(formatHistoryDuration(65_000)).toBe("1:05");
    expect(formatHistoryDuration(3_661_000)).toBe("1:01:01");
  });
});
