import { describe, expect, it } from "vitest";
import {
  freshRecommendations,
  orderDailyMixes,
  spaceArtists,
} from "./recommendationOrder";

const track = (id: string, artist: string, title = id) => ({
  id,
  title,
  artists: [{ id: artist, name: artist }],
  durationMs: 200000,
});

describe("recommendation order", () => {
  it("excludes queued recordings and duplicate candidates, retaining distinct versions", () => {
    const queued = track("1", "Artist", "Song");
    const live = track("3", "Artist", "Song (Live)");
    expect(
      freshRecommendations(
        [track("2", "Artist", "Song (Official Audio)"), live, live],
        [queued],
      ),
    ).toEqual([live]);
  });

  it("spaces artists across the queue boundary and keeps intentional repeats in shuffle", () => {
    const a = track("1", "A"),
      b = track("2", "B"),
      c = track("3", "C");
    expect(spaceArtists([a, a, b, c], [a])).toEqual([b, c, a, a]);
  });

  it("gives overlapping mixes distinct openers and preserves their unique tracks", () => {
    const tracks = Array.from({ length: 8 }, (_, i) =>
      track(String(i), String(i)),
    );
    const mix = {
      id: "mix",
      title: "Mix",
      description: "",
      clusterArtists: [],
      trackCount: 9,
      tracks: [...tracks, tracks[0]],
    };
    const input = {
      generatedAt: "2026-11-22",
      items: [mix, { ...mix, id: "another" }],
    };
    const output = orderDailyMixes(input);
    const [a, b] = output.items;
    expect(a.trackCount).toBe(8);
    expect(new Set(b.tracks)).toEqual(new Set(tracks));
    expect(
      a.tracks.slice(0, 4).some((t) => b.tracks.slice(0, 4).includes(t)),
    ).toBe(false);
    expect(orderDailyMixes(input)).toEqual(output);
    expect(
      orderDailyMixes({ ...input, generatedAt: "2026-11-23" }).items[0]
        .tracks[0],
    ).not.toBe(a.tracks[0]);
  });
});
