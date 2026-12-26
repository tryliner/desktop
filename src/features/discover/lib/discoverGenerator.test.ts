import { describe, expect, it, vi } from "vitest";
import type { SearchResult, Track as CatalogTrack } from "@/shared/contracts";
import {
  buildDiscoverPlaylistId,
  nextSeedIdForDiscover,
} from "../data/catalog";
import {
  loadDiscoverPlaylist,
  type DiscoverGeneratorDeps,
} from "./discoverGenerator";

function catalogTrack(
  id: string,
  artist = `Artist ${id}`,
  overrides: Partial<CatalogTrack> = {},
): CatalogTrack {
  return {
    id,
    title: `Song ${id}`,
    artists: [{ id: `a-${artist}`, name: artist }],
    durationMs: 195_000,
    cover: { url: `https://example.com/${id}.jpg`, width: 300, height: 300 },
    ...overrides,
  };
}

describe("loadDiscoverPlaylist", () => {
  it("loads Top 50 Poland using regional FEmusic_charts browse and falls back smoothly to 50 tracks", async () => {
    const browseCharts = vi.fn(async () => ({
      contents: {
        musicTwoRowItemRenderer: {
          title: { runs: [{ text: "Top 100 Songs Poland" }] },
          navigationEndpoint: {
            browseEndpoint: { browseId: "VLPL_POLAND_TOP" },
          },
        },
      },
    }));
    const getPlaylist = vi.fn(async (id: string) => ({
      tracks:
        id === "VLPL_POLAND_TOP"
          ? Array.from({ length: 55 }, (_, i) => catalogTrack(`pl-${i}`))
          : [],
    }));
    const deps: DiscoverGeneratorDeps = {
      browseCharts,
      getPlaylist,
      search: vi.fn(async () => []),
      getRadio: vi.fn(async () => ({ items: [] })),
    };

    const result = await loadDiscoverPlaylist("discover:chart:PL", deps);
    expect(browseCharts).toHaveBeenCalledWith("PL", undefined);
    expect(getPlaylist).toHaveBeenCalledWith("VLPL_POLAND_TOP", undefined);
    expect(result.title).toBe("Top 50 — Poland");
    expect(result.tracks).toHaveLength(50);
    expect(result.canRegenerate).toBe(false);
    expect(result.discoverMeta.sublabel).toBe("POLAND");
  });

  it("falls back to playlist and track search when charts browse fails", async () => {
    const deps: DiscoverGeneratorDeps = {
      browseCharts: vi.fn(async () => {
        throw new Error("charts unavailable");
      }),
      search: vi.fn(async (_q, type): Promise<SearchResult[]> => {
        if (type === "playlist") {
          return [
            {
              type: "playlist",
              id: "VLPL_USA",
              title: "Top 50 USA",
            },
          ];
        }
        return Array.from({ length: 30 }, (_, i) => ({
          type: "track" as const,
          ...catalogTrack(`us-search-${i}`),
        }));
      }),
      getPlaylist: vi.fn(async () => ({
        tracks: Array.from({ length: 25 }, (_, i) =>
          catalogTrack(`us-pl-${i}`),
        ),
      })),
      getRadio: vi.fn(async () => ({ items: [] })),
    };

    const result = await loadDiscoverPlaylist("discover:chart:US", deps);
    expect(result.title).toBe("Top 50 — USA");
    expect(result.tracks).toHaveLength(50);
  });

  it("generates randomized mood playlists that vary across seeds and filter duplicates/junk", async () => {
    const playlistTracks = Array.from({ length: 20 }, (_, i) =>
      catalogTrack(`chill-pl-${i}`, `ChillArtist${i % 6}`),
    );
    const searchTracks = [
      catalogTrack("junk-1", "Random"),
      ...Array.from({ length: 20 }, (_, i) =>
        catalogTrack(`chill-tr-${i}`, `IndArtist${i % 7}`),
      ),
    ];
    searchTracks[0].title = "Chill Mix 1 Hour Loop Slowed Reverb";

    const deps: DiscoverGeneratorDeps = {
      browseCharts: vi.fn(async () => ({})),
      search: vi.fn(async (_q, type): Promise<SearchResult[]> => {
        if (type === "playlist") {
          return Array.from({ length: 4 }, (_, i) => ({
            type: "playlist" as const,
            id: `VLPL_CHILL_${i}`,
            title: `Chill ${i}`,
          }));
        }
        return searchTracks.map((t) => ({ type: "track" as const, ...t }));
      }),
      getPlaylist: vi.fn(async () => ({ tracks: playlistTracks })),
      getRadio: vi.fn(async (id) => ({
        items: Array.from({ length: 12 }, (_, i) =>
          catalogTrack(`radio-${id}-${i}`, `RadioArtist${i}`),
        ),
      })),
    };

    const idA = buildDiscoverPlaylistId("mood", "chill", "seed-alpha");
    const idB = buildDiscoverPlaylistId("mood", "chill", "seed-beta");
    expect(nextSeedIdForDiscover(idA)).toMatch(/^discover:mood:chill:/);

    const mixA = await loadDiscoverPlaylist(idA, deps);
    const mixB = await loadDiscoverPlaylist(idB, deps);

    expect(mixA.title).toBe("Chill Vibes");
    expect(mixA.canRegenerate).toBe(true);
    expect(mixA.tracks.length).toBeGreaterThanOrEqual(25);
    expect(mixA.tracks.length).toBeLessThanOrEqual(35);
    expect(new Set(mixA.tracks.map((t) => t.id)).size).toBe(mixA.tracks.length);
    expect(mixA.tracks.map((t) => t.id)).not.toEqual(
      mixB.tracks.map((t) => t.id),
    );
  });

  it("loads Top 50 USA from authoritative external chart in rank order without touching IP-locked FEmusic_charts", async () => {
    const browseCharts = vi.fn(async () => ({}));
    const externalEntries = Array.from({ length: 20 }, (_, i) => ({
      rank: i + 1,
      artist: `US Artist ${i + 1}`,
      artists: [`US Artist ${i + 1}`],
      title: `US Hit ${i + 1}`,
    }));

    const search = vi.fn(async (query: string): Promise<SearchResult[]> => {
      const m = query.match(/US Artist (\d+) US Hit (\d+)/);
      if (!m) return [];
      const n = m[1];
      return [
        // Unwanted sped-up / long compilation candidate should lose to the real studio song
        {
          type: "track",
          ...catalogTrack(`us-sped-${n}`, `US Artist ${n}`, {
            title: `US Hit ${n} (Sped Up)`,
            durationMs: 150_000,
          }),
        },
        {
          type: "track",
          ...catalogTrack(`us-long-${n}`, `US Artist ${n}`, {
            title: `US Hit ${n}`,
            durationMs: 9 * 60 * 1000,
          }),
        },
        {
          type: "track",
          ...catalogTrack(`us-real-${n}`, `US Artist ${n}`, {
            title: `US Hit ${n}`,
            durationMs: 205_000,
          }),
        },
      ];
    });

    const deps: DiscoverGeneratorDeps = {
      fetchExternalChart: vi.fn(async () => externalEntries),
      browseCharts,
      search,
      getPlaylist: vi.fn(async () => ({ tracks: [] })),
      getRadio: vi.fn(async () => ({ items: [] })),
    };

    const result = await loadDiscoverPlaylist("discover:chart:US", deps);
    expect(browseCharts).not.toHaveBeenCalled();
    expect(result.title).toBe("Top 50 — USA");
    expect(result.tracks).toHaveLength(20);
    expect(result.tracks[0].id).toBe("us-real-1");
    expect(result.tracks[19].id).toBe("us-real-20");
  });

  it("excludes tracks longer than 7 minutes from mood and genre mixes", async () => {
    const longCompilation = catalogTrack("too-long-1", "DJ Mix", {
      title: "Evening Vibes",
      durationMs: 8 * 60 * 1000,
    });
    const exactSeven = catalogTrack("exact-7", "Artist Seven", {
      title: "Seven Minute Epic",
      durationMs: 7 * 60 * 1000,
    });
    const normalTracks = Array.from({ length: 12 }, (_, i) =>
      catalogTrack(`ok-${i}`, `GoodArtist${i}`),
    );

    const deps: DiscoverGeneratorDeps = {
      browseCharts: vi.fn(async () => ({})),
      search: vi.fn(async (_q, type): Promise<SearchResult[]> => {
        if (type === "playlist") {
          return [{ type: "playlist", id: "PL_MIX", title: "Chill Mix" }];
        }
        return [
          { type: "track", ...longCompilation },
          { type: "track", ...exactSeven },
          ...normalTracks.map((t) => ({ type: "track" as const, ...t })),
        ];
      }),
      getPlaylist: vi.fn(async () => ({
        tracks: [longCompilation, exactSeven, ...normalTracks],
      })),
      getRadio: vi.fn(async () => ({ items: [longCompilation] })),
    };

    const result = await loadDiscoverPlaylist(
      buildDiscoverPlaylistId("mood", "chill", "dur-seed"),
      deps,
    );
    expect(result.tracks.some((t) => t.id === "too-long-1")).toBe(false);
    expect(result.tracks.some((t) => t.id === "exact-7")).toBe(true);
    expect(result.tracks.every((t) => (t.durationMs ?? 0) <= 420_000)).toBe(
      true,
    );
  });

  it("loads mood and genre mixes via official browse categories without calling search", async () => {
    const search = vi.fn(async () => {
      throw new Error("search blocked with 403");
    });
    const browseMoodsAndGenres = vi.fn(async () => [
      {
        label: "Chill",
        browseId: "FEmusic_moods_and_genres_category",
        params: "ggMPOg1uX1JOQWZFeDByc2Jm",
      },
    ]);
    const browseCategoryPlaylists = vi.fn(async () => [
      { id: "VLRDCLAK_CHILL_1", title: "Chill Beats" },
      { id: "VLRDCLAK_CHILL_2", title: "Mellow Lofi Vibes" },
    ]);
    const getPlaylist = vi.fn(async (id: string) => ({
      tracks: Array.from({ length: 18 }, (_, i) =>
        catalogTrack(`${id}-t${i}`, `ChillArt${i}`),
      ),
    }));

    const deps: DiscoverGeneratorDeps = {
      browseCharts: vi.fn(async () => ({})),
      browseMoodsAndGenres,
      browseCategoryPlaylists,
      search,
      getPlaylist,
      getRadio: vi.fn(async () => ({ items: [] })),
    };

    const result = await loadDiscoverPlaylist(
      buildDiscoverPlaylistId("mood", "chill", "browse-first-seed"),
      deps,
    );

    expect(browseMoodsAndGenres).toHaveBeenCalledTimes(1);
    expect(browseCategoryPlaylists).toHaveBeenCalledTimes(1);
    expect(search).not.toHaveBeenCalled();
    expect(result.tracks.length).toBeGreaterThanOrEqual(25);
  });
});
