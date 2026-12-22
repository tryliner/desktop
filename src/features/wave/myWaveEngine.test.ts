import { describe, expect, it, vi } from "vitest";
import type { Track } from "@/shared/types";
import {
  buildMyWaveBatch,
  primaryArtistKey,
  spaceWaveArtists,
  type MyWaveSources,
} from "./myWaveEngine";

const track = (id: string, artist: string, title = `Song ${id}`): Track => ({
  id,
  title,
  artists: artist,
  artistList: [{ id: `art-${artist}`, name: artist }],
  coverUrl: `https://img/${id}`,
  durationMs: 180000,
  playCount: 0,
});

function deterministicRandom() {
  let seed = 42;
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

describe("My Wave Engine", () => {
  it("balances familiar liked/history music with discovery recommendations", async () => {
    const liked = Array.from({ length: 12 }, (_, i) =>
      track(`like-${i}`, `FavArtist ${i % 6}`),
    );
    const history = Array.from({ length: 8 }, (_, i) => ({
      track: track(`hist-${i}`, `HistArtist ${i % 4}`),
      listenedAtMs: Date.now() - 24 * 60 * 60 * 1000,
      completed: true,
    }));
    const related = Array.from({ length: 24 }, (_, i) =>
      track(`disc-${i}`, `NewArtist ${i % 10}`),
    );

    const sources: MyWaveSources = {
      getHistory: async () => history,
      getLikedTracks: async () => liked,
      getDailyMixTracks: async () => [],
      getRelatedTracks: async () => related,
      getFallbackTracks: async () => [],
    };

    const batch = await buildMyWaveBatch(sources, {
      balance: "balanced",
      batchSize: 20,
      random: deterministicRandom(),
    });

    expect(batch.coldStart).toBe(false);
    expect(batch.tracks).toHaveLength(20);
    expect(batch.familiarCount).toBeGreaterThanOrEqual(5);
    expect(batch.discoveryCount).toBeGreaterThanOrEqual(8);
    expect(batch.tasteArtists.length).toBeGreaterThan(0);

    // No duplicate IDs
    const ids = new Set(batch.tracks.map((t) => t.id));
    expect(ids.size).toBe(batch.tracks.length);

    // No consecutive tracks from the same primary artist
    for (let i = 1; i < batch.tracks.length; i++) {
      expect(primaryArtistKey(batch.tracks[i])).not.toBe(
        primaryArtistKey(batch.tracks[i - 1]),
      );
    }
  });

  it("avoids repeating queued tracks and recent wave history across refills", async () => {
    const liked = Array.from({ length: 15 }, (_, i) =>
      track(`l-${i}`, `Artist ${i}`),
    );
    const related = Array.from({ length: 30 }, (_, i) =>
      track(`r-${i}`, `Discovery ${i}`),
    );

    const sources: MyWaveSources = {
      getHistory: async () => [],
      getLikedTracks: async () => liked,
      getDailyMixTracks: async () => [],
      getRelatedTracks: async () => related,
      getFallbackTracks: async () => [],
    };

    const first = await buildMyWaveBatch(sources, {
      batchSize: 12,
      random: deterministicRandom(),
    });
    const firstIds = first.tracks.map((t) => t.id);

    const second = await buildMyWaveBatch(sources, {
      batchSize: 12,
      currentQueue: first.tracks,
      recentWaveIds: firstIds,
      random: deterministicRandom(),
    });

    expect(second.tracks).toHaveLength(12);
    for (const item of second.tracks) {
      expect(firstIds).not.toContain(item.id);
    }
    // Also avoids immediate same-artist repeat across queue boundary
    expect(primaryArtistKey(second.tracks[0])).not.toBe(
      primaryArtistKey(first.tracks[first.tracks.length - 1]),
    );
  });

  it("supports cold-start users with empty history via fallback catalog", async () => {
    const popular = Array.from({ length: 20 }, (_, i) =>
      track(`pop-${i}`, `PopArtist ${i}`),
    );
    const sources: MyWaveSources = {
      getHistory: async () => [],
      getLikedTracks: async () => [],
      getDailyMixTracks: async () => [],
      getRelatedTracks: async () => [],
      getFallbackTracks: async () => popular,
    };

    const batch = await buildMyWaveBatch(sources, {
      batchSize: 15,
      random: deterministicRandom(),
    });

    expect(batch.coldStart).toBe(true);
    expect(batch.tracks).toHaveLength(15);
    expect(batch.tracks.every((t) => t.id.startsWith("pop-"))).toBe(true);
  });

  it("recovers gracefully when multiple recommendation sources fail", async () => {
    const fallback = Array.from({ length: 15 }, (_, i) =>
      track(`fb-${i}`, `SafeArtist ${i}`),
    );
    const sources: MyWaveSources = {
      getHistory: vi.fn().mockRejectedValue(new Error("history 500")),
      getLikedTracks: vi.fn().mockRejectedValue(new Error("likes timeout")),
      getDailyMixTracks: vi.fn().mockRejectedValue(new Error("mixes 503")),
      getRelatedTracks: vi.fn().mockRejectedValue(new Error("radio failed")),
      getFallbackTracks: async () => fallback,
    };

    const batch = await buildMyWaveBatch(sources, {
      batchSize: 10,
      random: deterministicRandom(),
    });

    expect(batch.sourceErrors).toBeGreaterThanOrEqual(3);
    expect(batch.tracks).toHaveLength(10);
  });

  it("spaceWaveArtists breaks up long same-artist runs", () => {
    const clumped = [
      track("a1", "SameArtist"),
      track("a2", "SameArtist"),
      track("a3", "SameArtist"),
      track("b1", "Other One"),
      track("c1", "Other Two"),
      track("d1", "Other Three"),
    ];
    const spaced = spaceWaveArtists(clumped, [track("prev", "SameArtist")]);
    expect(primaryArtistKey(spaced[0])).not.toBe("sameartist");
    for (let i = 1; i < spaced.length; i++) {
      expect(primaryArtistKey(spaced[i])).not.toBe(
        primaryArtistKey(spaced[i - 1]),
      );
    }
  });

  it("excludes tracks longer than 7 minutes from My Wave batches", async () => {
    const longMix: Track = {
      ...track("long-mix-1", "DJ Comp", "Nonstop Hits"),
      durationMs: 12 * 60 * 1000,
    };
    const exactSeven: Track = {
      ...track("exact-7m", "LongArtist", "Seven Minute Track"),
      durationMs: 7 * 60 * 1000,
    };
    const shortTracks = Array.from({ length: 10 }, (_, i) =>
      track(`short-${i}`, `Artist ${i}`),
    );

    const sources: MyWaveSources = {
      getHistory: async () => [{ track: longMix, completed: true }],
      getLikedTracks: async () => [longMix, exactSeven],
      getDailyMixTracks: async () => [longMix, ...shortTracks],
      getRelatedTracks: async () => [longMix, ...shortTracks],
      getFallbackTracks: async () => [longMix, ...shortTracks],
    };

    const result = await buildMyWaveBatch(sources, {
      batchSize: 12,
      random: deterministicRandom(),
    });

    expect(result.tracks.some((t) => t.id === "long-mix-1")).toBe(false);
    expect(result.tracks.some((t) => t.id === "exact-7m")).toBe(true);
    expect(result.tracks.every((t) => (t.durationMs ?? 0) <= 420_000)).toBe(
      true,
    );
  });
});
