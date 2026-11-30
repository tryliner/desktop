import { describe, expect, it } from "vitest";
import {
  addTapEvent,
  buildTapLrc,
  formatLrcTime,
  nextTapPosition,
  splitTapLines,
  type TapEvent,
} from "./engine/tapSync";
import { buildManualLyricsCandidate } from "./engine/manualLyrics";

const lines = splitTapLines(
  "[ar:Someone]\n[00:01.00]Hello big world\n\nNext line\n",
);

function tap(events: TapEvent[], kind: TapEvent["kind"], ms: number) {
  return addTapEvent(events, { kind, ms });
}

describe("tap sync", () => {
  it("strips old LRC tags, metadata and blank rows", () => {
    expect(lines).toEqual([
      ["Hello", "big", "world"],
      ["Next", "line"],
    ]);
  });

  it("formats LRC timestamps", () => {
    expect(formatLrcTime(0)).toBe("00:00.00");
    expect(formatLrcTime(61_234)).toBe("01:01.23");
    expect(formatLrcTime(600_000)).toBe("10:00.00");
  });

  it("builds line LRC with a pause that ends the previous line", () => {
    let events: TapEvent[] = [];
    events = tap(events, "unit", 1_000);
    events = tap(events, "pause", 3_000);
    events = tap(events, "unit", 20_000);

    expect(nextTapPosition(lines, "line", events)).toBeNull();
    const lrc = buildTapLrc(lines, "line", events);
    expect(lrc).toBe(
      "[00:01.00]Hello big world\n[00:03.00]\n[00:20.00]Next line",
    );

    const parsed = buildManualLyricsCandidate(lrc)!.parsed;
    expect(parsed.syncedLines[1].isInstrumental).toBe(true);
    expect(parsed.syncedLines[0].durationMs).toBe(2_000);
  });

  it("builds word-level LRC that parses into word timings", () => {
    let events: TapEvent[] = [];
    for (const ms of [1_000, 1_500, 2_000]) events = tap(events, "unit", ms);
    expect(nextTapPosition(lines, "word", events)).toEqual({
      line: 1,
      word: 0,
    });
    for (const ms of [3_000, 3_400]) events = tap(events, "unit", ms);
    events = tap(events, "pause", 4_000);

    const lrc = buildTapLrc(lines, "word", events);
    expect(lrc).toBe(
      "[00:01.00]<00:01.00>Hello <00:01.50>big <00:02.00>world <00:03.00>\n" +
        "[00:03.00]<00:03.00>Next <00:03.40>line <00:04.00>\n" +
        "[00:04.00]",
    );

    const result = buildManualLyricsCandidate(lrc)!;
    expect(result.candidate.syncLevel).toBe("word_level");
    expect(result.parsed.syncedLines[0].words?.map((w) => w.timeMs)).toEqual([
      1_000, 1_500, 2_000,
    ]);
  });

  it("keeps stamps in order and ignores doubled pauses", () => {
    let events: TapEvent[] = [];
    events = tap(events, "pause", 500);
    expect(events).toEqual([]);
    events = tap(events, "unit", 5_000);
    events = tap(events, "unit", 4_000);
    events = tap(events, "pause", 6_000);
    events = tap(events, "pause", 7_000);
    expect(events.map((e) => e.ms)).toEqual([5_000, 5_000, 6_000]);
  });
});
