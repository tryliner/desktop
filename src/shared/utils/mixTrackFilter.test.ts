import { describe, expect, it } from "vitest";
import {
  MAX_MIX_TRACK_DURATION_MS,
  filterMixTracks,
  isAllowedMixTrack,
} from "./mixTrackFilter";

describe("mixTrackFilter", () => {
  it("allows normal songs up to and including 7 minutes", () => {
    expect(MAX_MIX_TRACK_DURATION_MS).toBe(420_000);
    expect(
      isAllowedMixTrack({ title: "Normal Song", durationMs: 210_000 }),
    ).toBe(true);
    expect(
      isAllowedMixTrack({ title: "Exact Seven Minutes", durationMs: 420_000 }),
    ).toBe(true);
    expect(isAllowedMixTrack({ title: "Unknown Length" })).toBe(true);
  });

  it("rejects songs strictly longer than 7 minutes", () => {
    expect(
      isAllowedMixTrack({ title: "Long Medley", durationMs: 420_001 }),
    ).toBe(false);
    expect(
      isAllowedMixTrack({ title: "Long Set", durationMs: 18 * 60 * 1000 }),
    ).toBe(false);
    expect(
      isAllowedMixTrack({ title: "Seconds Field", durationSec: 421 }),
    ).toBe(false);
  });

  it("rejects multi-song compilation / megamix titles even without duration metadata", () => {
    expect(isAllowedMixTrack({ title: "Summer Hits 1 Hour Mix" })).toBe(false);
    expect(isAllowedMixTrack({ title: "Non-Stop Mix 2026" })).toBe(false);
    expect(isAllowedMixTrack({ title: "Party Megamix Vol. 2" })).toBe(false);
    expect(isAllowedMixTrack({ title: "Club DJ Set Live" })).toBe(false);
    expect(isAllowedMixTrack({ title: "Mixtape Memories" })).toBe(true);
  });

  it("filters lists cleanly", () => {
    const tracks = [
      { id: "1", title: "Good Track", durationMs: 185_000 },
      { id: "2", title: "Too Long Mix", durationMs: 600_000 },
      { id: "3", title: "Borderline Seven", durationMs: 420_000 },
      { id: "4", title: "30 Min Mix of Pop", durationMs: 300_000 },
    ];
    expect(filterMixTracks(tracks).map((t) => t.id)).toEqual(["1", "3"]);
  });
});
