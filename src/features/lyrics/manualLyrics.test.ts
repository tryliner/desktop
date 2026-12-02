import { describe, expect, it } from "vitest";
import { buildManualLyricsCandidate } from "./engine/manualLyrics";

describe("buildManualLyricsCandidate", () => {
  it("reads LRC as line-synced lyrics", () => {
    const result = buildManualLyricsCandidate(
      "[ti:Song]\n[00:01.50]first line\n[00:04.00]second line\n",
    );

    expect(result?.candidate.lyrics.format).toBe("lrc");
    expect(result?.candidate.syncLevel).toBe("line_level");
    expect(result?.parsed.syncedLines.map((l) => l.text)).toEqual([
      "first line",
      "second line",
    ]);
    expect(result?.parsed.syncedLines[0].timeMs).toBe(1500);
  });

  it("reads plain text as unsynced lyrics that still render", () => {
    const result = buildManualLyricsCandidate(
      "first line\r\nsecond line\r\n\r\nthird line",
    );

    expect(result?.candidate.lyrics.format).toBe("plain");
    expect(result?.candidate.syncLevel).toBe("plain");
    expect(result?.parsed.braccatoLyrics.length).toBeGreaterThan(0);
    expect(result?.parsed.plainLyrics).toContain("third line");
  });

  it("returns null for empty input", () => {
    expect(buildManualLyricsCandidate("   \n  ")).toBeNull();
  });
});
