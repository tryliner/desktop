import { describe, expect, it } from "vitest";
import { lyricCursor, toOverlayLyrics, wordGroups } from "./overlayLyrics";

describe("wordGroups", () => {
  it("puts the syllables of a word together, split at the spaces", () => {
    const pieces = ["beau", "ti", "ful ", "day", " to", "night"].map(
      (text) => ({ text }),
    );
    expect(wordGroups(pieces)).toEqual([0, 0, 0, 1, 2, 2]);
  });
});

const word = (timeMs: number, endMs: number, text: string) => ({
  timeMs,
  endMs,
  text,
});

describe("toOverlayLyrics", () => {
  it("keeps nothing for plain lyrics, all lines at 0", () => {
    expect(
      toOverlayLyrics("t", [
        { timeMs: 0, text: "one" },
        { timeMs: 0, text: "two" },
      ]),
    ).toBeNull();
    expect(toOverlayLyrics("t", [])).toBeNull();
  });

  it("is line-level when a sung line has no word timings", () => {
    const lyrics = toOverlayLyrics("t", [
      { timeMs: 1000, text: "one", words: [word(1000, 1400, "one")] },
      { timeMs: 3000, text: "two" },
    ])!;
    expect(lyrics.wordLevel).toBe(false);
    expect(lyrics.lines.map((l) => l.t)).toEqual([1000, 3000]);
  });

  it("is word-level when every sung line has them, without background or blank words", () => {
    const lyrics = toOverlayLyrics("t", [
      {
        timeMs: 1000,
        text: "hello world",
        words: [
          word(1000, 1300, "hello "),
          word(1300, 1350, " "),
          { ...word(1300, 1600, "(ooh)"), isBackground: true },
          word(1400, 1800, "world"),
        ],
      },
      { timeMs: 2000, text: "", isInstrumental: true },
    ])!;
    expect(lyrics.wordLevel).toBe(true);
    expect(lyrics.lines[0]!.words!.map((w) => w.text)).toEqual([
      "hello ",
      "world",
    ]);
    expect(lyrics.lines[1]!.text).toBe("");
  });

  it("keeps syllables of one word together, the spaces only where the text has them", () => {
    const lyrics = toOverlayLyrics("t", [
      {
        timeMs: 1000,
        text: "beautiful day",
        words: [
          word(1000, 1200, "beau"),
          word(1200, 1400, "ti"),
          word(1400, 1600, "ful"),
          word(1600, 1650, " "),
          word(1650, 2000, "day"),
        ],
      },
    ])!;
    expect(lyrics.lines[0]!.words!.map((w) => w.text).join("")).toBe(
      "beautiful day",
    );
  });
});

describe("lyricCursor", () => {
  const lyrics = toOverlayLyrics("t", [
    {
      timeMs: 1000,
      text: "a b",
      words: [word(1000, 1500, "a"), word(1500, 2000, "b")],
    },
    { timeMs: 3000, text: "c", words: [word(3200, 3600, "c")] },
  ])!;

  it("finds the last started line and word", () => {
    expect(lyricCursor(lyrics, 500)).toEqual({ line: -1, word: -1 });
    expect(lyricCursor(lyrics, 1000)).toEqual({ line: 0, word: 0 });
    expect(lyricCursor(lyrics, 1700)).toEqual({ line: 0, word: 1 });
    // the line has started, its first word not yet
    expect(lyricCursor(lyrics, 3100)).toEqual({ line: 1, word: -1 });
    expect(lyricCursor(lyrics, 9000)).toEqual({ line: 1, word: 0 });
    expect(lyricCursor(null, 1000)).toEqual({ line: -1, word: -1 });
  });
});
