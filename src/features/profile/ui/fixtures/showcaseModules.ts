import type { ProfileModule } from "../../model/types";
import trackCoverFixture from "./track-cover.webp";
import trackGlowFixture from "./track-glow.webp";
import artistFixture2 from "./artist-2.webp";
import artistFixture5 from "./artist-5.webp";
import avatarFixture from "./avatar.webp";
import friendFixture1 from "./friend-1.webp";
import friendFixture2 from "./friend-2.webp";
import friendFixture3 from "./friend-3.webp";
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

const WALL_FRIENDS = [
  { displayName: "Alex", username: "alex", avatarUrl: friendFixture1 },
  { displayName: "Mira", username: "mira", avatarUrl: friendFixture2 },
  { displayName: "Theo", username: "theo", avatarUrl: friendFixture3 },
];

export function showcaseTestModules(ownerName: string): ProfileModule[] {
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
      kind: "taste-match",
      percent: 78,
      sharedArtists: ["Joji", "Glaive", "Magdalena Bay"],
      avatarUrls: [avatarFixture, artistFixture2],
    },
    {
      kind: "monthly-recap",
      month: "2026-10",
      minutes: 2469,
      track: {
        title: "Schroom Clouds",
        artist: "A$AP Rocky",
        coverUrl: trackCoverFixture,
      },
      trackPlays: 71,
      artist: { name: "Joji", imageUrl: artistFixture5 },
      artistPlays: 64,
    },
    {
      kind: "lyric-quote",
      track: {
        title: "Glimpse of Us",
        artist: "Joji",
        coverUrl: artistFixture5,
      },
      line: "'Cause sometimes I look in her eyes, and that's where I find a glimpse of us",
    },
    {
      kind: "shelf",
      total: 24,
      albums: SHELF_ALBUMS.map(([title, artist], index) => ({
        title,
        artist,
        coverUrl: SHELF_COVERS[index % SHELF_COVERS.length],
      })),
    },
    {
      kind: "friends-wall",
      ownerName,
      total: 9,
      stickers: Array.from({ length: 9 }, (_, index) => ({
        author: WALL_FRIENDS[index % WALL_FRIENDS.length],
        text: "Лучший вкус",
        emoji: index < 2 ? "raising-hands" : undefined,
      })),
    },
  ];
}
