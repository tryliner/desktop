import { describe, expect, it, vi } from "vitest";
import type { DailyMixItem, Track } from "@/shared/contracts";
import { supplementDailyMixes } from "./extraDailyMixes";

function track(id: string, artist: string): Track {
  return {
    id,
    title: `Track ${id}`,
    artists: [{ id: `artist-${artist}`, name: artist }],
    durationMs: 180_000,
    cover: { url: `https://example.com/${id}.jpg`, width: 300, height: 300 },
  };
}

function serverMix(num: number, artist: string): DailyMixItem {
  const tracks = Array.from({ length: 10 }, (_, i) =>
    track(`s${num}-${i}`, `${artist}-${i}`),
  );
  return {
    id: `daily-mix-${num}`,
    title: `Daily Mix ${num}`,
    description: `${artist} and more`,
    clusterArtists: [artist],
    trackCount: tracks.length,
    tracks,
  };
}

describe("supplementDailyMixes", () => {
  it("expands server mixes up to 6 numbered mixes plus Discover, Chill, and Energy mixes without duplicate tracks", async () => {
    const base = {
      items: [serverMix(1, "Alpha"), serverMix(2, "Beta")],
      generatedAt: "2026-11-22",
    };

    const seedTracks = [
      track("seed-alpha", "Alpha"),
      track("seed-gamma", "Gamma"),
      track("seed-delta", "Delta"),
      track("seed-epsilon", "Epsilon"),
      track("seed-zeta", "Zeta"),
    ];

    const result = await supplementDailyMixes(
      base,
      {
        getSeedTracks: vi.fn(async () => seedTracks),
        getRadio: vi.fn(async (id) => ({
          items: Array.from({ length: 15 }, (_, i) =>
            track(`radio-${id}-${i}`, `R-${id}-${i}`),
          ),
        })),
        searchTracks: vi.fn(async (query) => {
          const prefix = query.includes("chill") ? "chill" : "energy";
          return Array.from({ length: 15 }, (_, i) =>
            track(`${prefix}-${i}`, `${prefix}-artist-${i}`),
          );
        }),
      },
      new Set(),
    );

    const titles = result.items.map((m) => m.title);
    expect(titles).toContain("Daily Mix 1");
    expect(titles).toContain("Daily Mix 2");
    expect(titles).toContain("Daily Mix 3");
    expect(titles).toContain("Daily Mix 4");
    expect(titles).toContain("Daily Mix 5");
    expect(titles).toContain("Daily Mix 6");
    expect(titles).toContain("Discover Mix");
    expect(titles).toContain("Chill Mix");
    expect(titles).toContain("Energy Mix");

    const allIds = result.items.flatMap((m) => m.tracks.map((t) => t.id));
    expect(new Set(allIds).size).toBe(allIds.length);
  });

  it("handles empty server mixes gracefully for new accounts", async () => {
    const result = await supplementDailyMixes(
      { items: [], generatedAt: "2026-11-22" },
      {
        getSeedTracks: vi.fn(async () => [
          track("pop-1", "Artist One"),
          track("pop-2", "Artist Two"),
        ]),
        getRadio: vi.fn(async (id) => ({
          items: Array.from({ length: 10 }, (_, i) =>
            track(`r-${id}-${i}`, `RA-${id}-${i}`),
          ),
        })),
        searchTracks: vi.fn(async (q) =>
          Array.from({ length: 10 }, (_, i) =>
            track(`s-${q.slice(0, 5)}-${i}`, `SA-${i}`),
          ),
        ),
      },
      new Set(),
    );

    expect(result.items.length).toBeGreaterThanOrEqual(4);
    expect(result.items[0]?.title).toBe("Daily Mix 1");
  });
});
