import { describe, expect, it } from "vitest";
import type { ProfileModule as ApiModule } from "@/shared/contracts";
import { listeningModules } from "./listeningModules";

const PLACE = { x: 0, y: 0, w: 2, h: 1 };

const track = {
  id: "abcdefghijk",
  title: "Glimpse of Us",
  artists: [
    { id: "a1", name: "Joji" },
    { id: null, name: "Guest" },
  ],
  durationMs: 233_000,
  cover: {
    url: "https://lh3.googleusercontent.com/cover=w120-h120-l90-rj",
    width: 120,
    height: 120,
  },
};

describe("listening modules from the profile api", () => {
  it("maps the four listening modules and skips the rest", () => {
    const modules: ApiModule[] = [
      {
        ...PLACE,
        id: "top_tracks",
        type: "top_tracks",
        state: "ready",
        data: {
          range: "month",
          listenedMs: 90_000,
          items: [{ track, plays: 4 }],
        },
      },
      {
        ...PLACE,
        id: "top_artists",
        type: "top_artists",
        state: "ready",
        data: {
          range: "month",
          items: [
            { artist: { id: "a1", name: "Joji" }, plays: 4, cover: null },
          ],
        },
      },
      {
        ...PLACE,
        id: "recent_tracks",
        type: "recent_tracks",
        state: "ready",
        data: {
          items: [
            {
              track: { ...track, cover: undefined },
              playedAt: "2026-11-13T10:00:00.000Z",
            },
          ],
        },
      },
      {
        ...PLACE,
        id: "pinned_playlists",
        type: "pinned_playlists",
        state: "empty",
      },
      {
        ...PLACE,
        id: "taste_match",
        type: "taste_match",
        state: "unavailable",
      },
    ];

    expect(listeningModules(modules)).toEqual([
      {
        kind: "top-tracks",
        listenedMs: 90_000,
        tracks: [
          {
            title: "Glimpse of Us",
            artist: "Joji, Guest",
            coverUrl:
              "https://lh3.googleusercontent.com/cover=w256-h256-l90-rj",
            playable: expect.objectContaining({
              id: "abcdefghijk",
              artistList: [
                { id: "a1", name: "Joji" },
                { id: "", name: "Guest" },
              ],
            }),
          },
        ],
      },
      {
        kind: "top-artists",
        artists: [{ id: "a1", name: "Joji", imageUrl: undefined }],
      },
      {
        kind: "recent",
        tracks: [
          {
            title: "Glimpse of Us",
            artist: "Joji, Guest",
            coverUrl: undefined,
            playable: expect.objectContaining({ id: "abcdefghijk" }),
            playedAt: Date.parse("2026-11-13T10:00:00.000Z"),
          },
        ],
      },
    ]);
  });

  it("lays the on repeat days out monday first", () => {
    const days = [
      "2026-11-07",
      "2026-11-08",
      "2026-11-09",
      "2026-11-10",
      "2026-11-11",
      "2026-11-12",
      "2026-11-13",
    ].map((date, index) => ({ date, plays: index + 1 }));

    const [onRepeat] = listeningModules([
      {
        ...PLACE,
        id: "on_repeat",
        type: "on_repeat",
        state: "ready",
        data: { track, plays: 28, days },
      },
    ]);

    expect(onRepeat).toMatchObject({
      kind: "on-repeat",
      playCount: 28,
      dailyPlays: [3, 4, 5, 6, 7, 1, 2],
    });
  });
});
