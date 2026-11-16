import { describe, expect, it } from "vitest";
import type { ApiProfileModule, ProfileLayoutModule } from "@/shared/api";
import {
  isSetUp,
  layoutBody,
  layoutFromView,
  moduleFromApi,
  weekdayPlays,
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
      tracks: [
        { title: "Song", artist: "One, Two", coverUrl: "https://cover/1.jpg" },
      ],
    });
  });

  it("turns empty and unavailable cards into placeholders", () => {
    expect(
      moduleFromApi({ id: "shelf", type: "shelf", state: "empty" }),
    ).toEqual({
      id: "shelf",
      kind: "placeholder",
      type: "shelf",
      state: "empty",
    });
  });

  it("reads the recap without an artist and in minutes", () => {
    const recap = moduleFromApi({
      id: "monthly_recap",
      type: "monthly_recap",
      state: "ready",
      data: {
        month: "2026-10",
        listenedMs: 150_000,
        track: { track: { ...TRACK, cover: undefined }, plays: 4 },
        artist: null,
      },
    });
    expect(recap).toEqual({
      id: "monthly_recap",
      kind: "monthly-recap",
      month: "2026-10",
      minutes: 3,
      track: { title: "Song", artist: "One, Two", coverUrl: "" },
      trackPlays: 4,
    });
  });

  it("shows both avatars on a taste match", () => {
    const match = moduleFromApi(
      {
        id: "taste_match",
        type: "taste_match",
        state: "ready",
        data: { percent: 70, sharedArtists: [{ id: "a", name: "Joji" }] },
      },
      { ownerAvatarUrl: "owner.png", viewerAvatarUrl: null },
    );
    expect(match).toMatchObject({
      percent: 70,
      sharedArtists: ["Joji"],
      avatarUrls: ["owner.png"],
    });
  });
});

describe("weekdayPlays", () => {
  it("puts the last seven utc days on monday-first weekdays", () => {
    // 2026-11-09 is a monday
    const days = Array.from({ length: 7 }, (_, index) => ({
      date: `2026-11-${String(11 + index).padStart(2, "0")}`,
      plays: index + 1,
    }));
    // wednesday 11th .. tuesday 17th
    expect(weekdayPlays(days)).toEqual([6, 7, 1, 2, 3, 4, 5]);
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
  it("needs a line for the quote and a playlist for the pins, nothing for the rest", () => {
    expect(isSetUp("lyric_quote", { trackId: null, line: null })).toBe(false);
    expect(isSetUp("lyric_quote", { trackId: "t", line: "a line" })).toBe(true);
    expect(isSetUp("pinned_playlists", { playlistIds: [] })).toBe(false);
    expect(isSetUp("pinned_playlists", { playlistIds: ["p"] })).toBe(true);
    expect(isSetUp("top_tracks", {})).toBe(true);
  });
});
