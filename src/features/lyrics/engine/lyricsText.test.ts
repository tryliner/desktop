import { describe, expect, it } from "vitest";
import type { Lyric } from "@braccato/parsers";
import { lineText, lyricsText } from "./lyricsText";

function line(words: string, extra: Partial<Lyric> = {}): Lyric {
  return { startTimeMs: 0, durationMs: 0, words, ...extra };
}

describe("lyrics text for copying", () => {
  it("tidies the spaces inside a line", () => {
    expect(lineText(line("  one \n  two "))).toBe("one two");
  });

  it("has no text for a missing line or an instrumental break", () => {
    expect(lineText(undefined)).toBe("");
    expect(lineText(line("♪", { isInstrumental: true }))).toBe("");
  });

  it("puts every line on its own row and keeps one gap between verses", () => {
    expect(
      lyricsText([
        line("", { isInstrumental: true }),
        line("first"),
        line("second"),
        line(""),
        line("", { isInstrumental: true }),
        line("third"),
        line(""),
      ]),
    ).toBe("first\nsecond\n\nthird");
  });
});
