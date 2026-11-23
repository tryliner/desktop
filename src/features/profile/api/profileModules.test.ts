import { describe, expect, it } from "vitest";
import type { ApiProfileModule, ProfileLayoutModule } from "@/shared/api";
import {
  isModuleEmpty,
  isSetUp,
  layoutBody,
  layoutFromView,
  moduleFromApi,
} from "./profileModules";

const TRACK = {
  id: "abcdefghijk",
  title: "Song",
  artists: [
    { id: "a1", name: "One" },
    { id: null, name: "Two" },
  ],
  durationMs: 180_000,
  cover: { url: "https://cover/1.jpg", width: 100, height: 100 },
};

function stored(
  id: string,
  visibility: ProfileLayoutModule["visibility"] = "everyone",
): ProfileLayoutModule {
  return { id, type: "top_tracks", visibility, settings: {} };
}
describe("moduleFromApi", () => {
  it("keeps the artist id of a top artist so its photo and page can load", () => {
    const module: ApiProfileModule = {
      id: "top_artists",
      type: "top_artists",
      state: "ready",
      data: {
        range: "month",
        items: [
          {
            artist: { id: "UCartist1", name: "madk1d" },
            plays: 12,
            cover: { url: "https://cover/song.jpg", width: 100, height: 100 },
          },
        ],
      },
    };
    expect(moduleFromApi(module)).toEqual({
      id: "top_artists",
      kind: "top-artists",
      range: "month",
      artists: [
        {
          id: "UCartist1",
          name: "madk1d",
          imageUrl: "https://cover/song.jpg",
        },
      ],
    });
  });

  it("maps a ready card to its desktop module, keeping the api id", () => {
    const module: ApiProfileModule = {
      id: "top_tracks",
      type: "top_tracks",
      state: "ready",
      data: {
        range: "month",
        listenedMs: 60_000,
        items: [{ track: TRACK, plays: 3 }],
      },
    };
    expect(moduleFromApi(module)).toEqual({
      id: "top_tracks",
      kind: "top-tracks",
      listenedMs: 60_000,
      range: "month",
      tracks: [
        {
          title: "Song",
          artist: "One, Two",
          coverUrl: "https://cover/1.jpg",
          playable: {
            id: "abcdefghijk",
            title: "Song",
            artists: "One, Two",
            artistList: [
              { id: "a1", name: "One" },
              { id: "", name: "Two" },
            ],
            artistId: "a1",
            coverUrl: "https://cover/1.jpg",
            durationMs: 180_000,
            playCount: 0,
            explicit: undefined,
            album: undefined,
          },
        },
      ],
    });
  });

  it("maps a recent_tracks module with playable track data", () => {
    const playedAt = "2026-11-19T18:00:00.000Z";
    const module: ApiProfileModule = {
      id: "recent_tracks",
      type: "recent_tracks",
      state: "ready",
      data: {
        items: [{ track: TRACK, playedAt }],
      },
    };
    const mapped = moduleFromApi(module);
    expect(mapped).toMatchObject({
      id: "recent_tracks",
      kind: "recent",
      tracks: [
        {
          title: "Song",
          artist: "One, Two",
          coverUrl: "https://cover/1.jpg",
          playedAt: Date.parse(playedAt),
          playable: {
            id: "abcdefghijk",
            title: "Song",
          },
        },
      ],
    });
  });

  it("maps a saved_albums module with album id, cover and author", () => {
    const module: ApiProfileModule = {
      id: "saved_albums-1",
      type: "saved_albums",
      state: "ready",
      data: {
        total: 5,
        items: [
          {
            id: "album-abc",
            album: {
              title: "Test Album",
              author: "Artist A",
              cover: { url: "https://cover/a.jpg", width: 300, height: 300 },
            },
          },
        ],
      },
    };
    expect(moduleFromApi(module)).toEqual({
      id: "saved_albums-1",
      kind: "saved-albums",
      total: 5,
      albums: [
        {
          id: "album-abc",
          title: "Test Album",
          artist: "Artist A",
          coverUrl: "https://cover/a.jpg",
        },
      ],
    });
  });

  it("turns empty and unavailable cards into placeholders", () => {
    expect(
      moduleFromApi({
        id: "saved",
        type: "saved",
        state: "empty",
      }),
    ).toEqual({
      id: "saved",
      kind: "placeholder",
      type: "saved",
      state: "empty",
    });
  });

  it("handles legacy shelf module type for backward compatibility", () => {
    expect(
      moduleFromApi({
        id: "shelf-1",
        type: "shelf" as any,
        state: "ready",
        data: {
          total: 1,
          items: [
            {
              id: "album-1",
              album: {
                title: "Legacy Album",
                author: "Legacy Artist",
                cover: {
                  url: "https://cover/leg.jpg",
                  width: 100,
                  height: 100,
                },
              },
            },
          ],
        },
      } as any),
    ).toEqual({
      id: "shelf-1",
      kind: "saved-albums",
      total: 1,
      albums: [
        {
          id: "album-1",
          title: "Legacy Album",
          artist: "Legacy Artist",
          coverUrl: "https://cover/leg.jpg",
        },
      ],
    });
  });
});

describe("layout", () => {
  it("reads the view's columns, then its hidden section", () => {
    const card = (id: string) => ({ id });
    expect(
      layoutFromView({
        columns: [[card("a"), card("b")], [card("c")]],
        hidden: [[card("d")], []],
      }),
    ).toEqual([["a", "b"], ["c"], ["d"], []]);
    // a visitor gets no hidden section
    expect(layoutFromView({ columns: [[card("a")], []] })).toEqual([
      ["a"],
      [],
      [],
      [],
    ]);
  });

  it("sends settings for the modules they name, each module once", () => {
    const body = layoutBody(
      [["a", "b", "a"], [], [], []],
      {
        columns: [[stored("a"), stored("b")], []],
        hidden: [[], []],
      },
      3,
      new Map([["a", { range: "all" }]]),
    );
    expect(body).toEqual({
      revision: 3,
      columns: [
        [
          { id: "a", type: "top_tracks", settings: { range: "all" } },
          { id: "b", type: "top_tracks" },
        ],
        [],
      ],
      hidden: [[], []],
    });
  });

  it("sends the columns as they are and keeps a stored module they do not hold", () => {
    const body = layoutBody(
      [["c", "a"], ["b"], ["d"], []],
      {
        columns: [[stored("a"), stored("b", "friends")], []],
        hidden: [[stored("c"), stored("d")], [stored("kept")]],
      },
      7,
    );
    const entry = (id: string) => ({ id, type: "top_tracks" });
    expect(body).toEqual({
      revision: 7,
      columns: [[entry("c"), entry("a")], [entry("b")]],
      // "kept" is not in the columns: it stays where it was instead of being removed
      hidden: [[entry("d")], [entry("kept")]],
    });
  });
});

describe("isSetUp", () => {
  it("needs either 2 or 4 playlists for the pins, 1 album for saved albums, nothing for the rest", () => {
    expect(isSetUp("pinned_playlists", { playlistIds: [] })).toBe(false);
    expect(isSetUp("pinned_playlists", { playlistIds: ["p"] })).toBe(false);
    expect(isSetUp("pinned_playlists", { playlistIds: ["p1", "p2"] })).toBe(
      true,
    );
    expect(
      isSetUp("pinned_playlists", { playlistIds: ["p1", "p2", "p3"] }),
    ).toBe(false);
    expect(
      isSetUp("pinned_playlists", { playlistIds: ["p1", "p2", "p3", "p4"] }),
    ).toBe(true);
    expect(isSetUp("saved", { albumIds: [] })).toBe(false);
    expect(isSetUp("saved", {})).toBe(false);
    expect(isSetUp("saved", { albumIds: ["a1"] })).toBe(true);
    expect(isSetUp("saved_albums", { albumIds: ["a1"] })).toBe(true);
    expect(isSetUp("top_tracks", {})).toBe(true);
  });
});

describe("isModuleEmpty", () => {
  it("treats null, undefined and placeholders as empty", () => {
    expect(isModuleEmpty(null)).toBe(true);
    expect(isModuleEmpty(undefined)).toBe(true);
    expect(
      isModuleEmpty({
        id: "saved_albums",
        kind: "placeholder",
        type: "saved_albums",
        state: "empty",
      }),
    ).toBe(true);
    expect(
      isModuleEmpty({
        id: "top_tracks",
        kind: "placeholder",
        type: "top_tracks",
        state: "unavailable",
      }),
    ).toBe(true);
  });

  it("checks item arrays of modules", () => {
    expect(
      isModuleEmpty({
        id: "top_tracks",
        kind: "top-tracks",
        tracks: [],
        listenedMs: 0,
      }),
    ).toBe(true);
    expect(
      isModuleEmpty({
        id: "top_tracks",
        kind: "top-tracks",
        tracks: [{ title: "T", artist: "A" }],
        listenedMs: 100,
      }),
    ).toBe(false);

    expect(
      isModuleEmpty({
        id: "pinned",
        kind: "pinned-playlists",
        playlists: [
          { title: "P1", coverUrl: "", trackCount: 1, durationMs: 100 },
        ],
      }),
    ).toBe(true);
    expect(
      isModuleEmpty({
        id: "pinned",
        kind: "pinned-playlists",
        playlists: [
          { title: "P1", coverUrl: "", trackCount: 1, durationMs: 100 },
          { title: "P2", coverUrl: "", trackCount: 2, durationMs: 200 },
        ],
      }),
    ).toBe(false);

    expect(
      isModuleEmpty({
        id: "saved_albums",
        kind: "saved-albums",
        albums: [],
        total: 0,
      }),
    ).toBe(true);
    expect(
      isModuleEmpty({
        id: "saved_albums",
        kind: "saved-albums",
        albums: [{ title: "A", artist: "Art", coverUrl: "" }],
        total: 1,
      }),
    ).toBe(false);
  });
});
