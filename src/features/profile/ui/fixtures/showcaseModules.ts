import type { ProfileModule } from "../../model/types";
import trackCoverFixture from "./track-cover.webp";
import trackGlowFixture from "./track-glow.webp";
import playlistFixture1 from "./playlist-1.webp";
import playlistFixture2 from "./playlist-2.webp";

const SHELF_COVERS = [
  playlistFixture1,
  trackGlowFixture,
  playlistFixture2,
  trackCoverFixture,
];

const SHELF_ALBUMS = [
  ["channel ORANGE", "Frank Ocean"],
  ["KC2D", "Mac Miller"],
  ["Gemini Rights", "Steve Lacy"],
  ["Blonde", "Frank Ocean"],
  ["Swimming", "Mac Miller"],
  ["Circles", "Mac Miller"],
  ["Take Care", "Drake"],
  ["Currents", "Tame Impala"],
];

export function showcaseTestModules(_ownerName: string): ProfileModule[] {
  return [
    {
      kind: "pinned-playlists",
      playlists: [
        {
          title: "Ночная смена",
          coverUrl: playlistFixture1,
          trackCount: 48,
          durationMs: (2 * 60 + 51) * 60000,
        },
        {
          title: "Летнее",
          coverUrl: playlistFixture2,
          trackCount: 12,
          durationMs: 51 * 60000,
        },
      ],
    },
    {
      kind: "saved-albums",
      total: 24,
      albums: SHELF_ALBUMS.map(([title, artist], index) => ({
        id: `album-${index + 1}`,
        title,
        artist,
        coverUrl: SHELF_COVERS[index % SHELF_COVERS.length],
      })),
    },
  ];
}
