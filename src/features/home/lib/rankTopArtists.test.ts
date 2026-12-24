import { describe, expect, it } from "vitest";
import type { PlaybackHistoryItem } from "@/shared/contracts";
import { rankTopArtists } from "./rankTopArtists";

function play(
  artists: { id: string | null; name: string }[],
  playedDurationMs = 1000,
  skipped = false,
) {
  return {
    track: { artists },
    playedDurationMs,
    skipped,
  } as PlaybackHistoryItem;
}

const a = { id: "a", name: "A" };
const b = { id: "b", name: "B" };

describe("rankTopArtists", () => {
  it("orders by plays, then by time listened", () => {
    const ranked = rankTopArtists(
      [play([a]), play([b], 5000), play([b]), play([a]), play([b])],
      5,
    );
    expect(ranked.map((artist) => artist.id)).toEqual(["b", "a"]);
    expect(ranked[0]).toMatchObject({ plays: 3, playedMs: 7000 });
  });

  it("ignores skips and artists without an id", () => {
    const ranked = rankTopArtists(
      [play([a], 1000, true), play([{ id: null, name: "X" }, b])],
      5,
    );
    expect(ranked.map((artist) => artist.id)).toEqual(["b"]);
  });

  it("cuts the list to the limit", () => {
    expect(rankTopArtists([play([a, b])], 1)).toHaveLength(1);
  });
});
