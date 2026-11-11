import type { Cover, Track, UserPlaylist } from "@/shared/contracts";

const COVER_FILES = import.meta.glob<string>("./covers/*.jpg", {
  eager: true,
  query: "?url",
  import: "default",
});

const COVERS = Object.keys(COVER_FILES)
  .sort()
  .map((path) => COVER_FILES[path] ?? "");

export function coverAt(index: number): string {
  return COVERS[index % Math.max(1, COVERS.length)] ?? "";
}

function cover(index: number): Cover {
  return { url: coverAt(index), width: 320, height: 320 };
}

export interface MockArtist {
  id: string;
  name: string;
  coverIndex: number;
}

export const MOCK_ARTISTS: MockArtist[] = [
  { id: "ar-joji", name: "Joji", coverIndex: 2 },
  { id: "ar-glaive", name: "Glaive", coverIndex: 7 },
  { id: "ar-magdalena", name: "Magdalena Bay", coverIndex: 16 },
  { id: "ar-drake", name: "Drake", coverIndex: 4 },
  { id: "ar-olivia", name: "Olivia Rodrigo", coverIndex: 5 },
  { id: "ar-yeat", name: "Yeat", coverIndex: 17 },
  { id: "ar-kanye", name: "Kanye West", coverIndex: 18 },
  { id: "ar-mac", name: "Mac Miller", coverIndex: 1 },
  { id: "ar-kendrick", name: "Kendrick Lamar", coverIndex: 15 },
  { id: "ar-mayot", name: "MAYOT", coverIndex: 0 },
  { id: "ar-whitek3d", name: "Whitek3d", coverIndex: 10 },
  { id: "ar-asap", name: "A$AP Rocky", coverIndex: 13 },
  { id: "ar-frank", name: "Frank Ocean", coverIndex: 11 },
  { id: "ar-eminem", name: "Eminem", coverIndex: 3 },
];

const TRACK_ROWS: [string, string, number, number][] = [
  ["Glimpse of Us", "ar-joji", 2, 233_000],
  ["Кусай локти", "ar-mayot", 0, 171_000],
  ["Objects In The Mirror", "ar-mac", 1, 240_000],
  ["Schroom Clouds", "ar-asap", 13, 198_000],
  ["Катюха (Speed up)", "ar-whitek3d", 10, 142_000],
  ["Luther", "ar-kendrick", 15, 177_000],
  ["Image", "ar-magdalena", 16, 214_000],
  ["Pretty", "ar-glaive", 7, 165_000],
  ["Slow Dancing in the Dark", "ar-joji", 2, 209_000],
  ["Cleaning", "ar-glaive", 7, 153_000],
  ["Pyramids", "ar-frank", 11, 593_000],
  ["Without Me", "ar-eminem", 3, 290_000],
  ["vampire", "ar-olivia", 5, 219_000],
  ["Sorry Bout That", "ar-yeat", 17, 132_000],
  ["Runaway", "ar-kanye", 18, 547_000],
  ["Hotline Bling", "ar-drake", 4, 267_000],
  ["Killer", "ar-magdalena", 12, 201_000],
  ["Self Care", "ar-mac", 1, 345_000],
  ["Nights", "ar-frank", 11, 307_000],
  ["SLOW MOTION", "ar-yeat", 19, 156_000],
  ["Ночная смена", "ar-mayot", 8, 188_000],
  ["Летнее", "ar-whitek3d", 9, 164_000],
  ["Exist for Love", "ar-glaive", 14, 196_000],
  ["Good Days", "ar-joji", 6, 279_000],
];

function artistOf(id: string): MockArtist {
  return MOCK_ARTISTS.find((artist) => artist.id === id) ?? MOCK_ARTISTS[0]!;
}

export const MOCK_TRACKS: Track[] = TRACK_ROWS.map(
  ([title, artistId, coverIndex, durationMs], index) => {
    const artist = artistOf(artistId);
    return {
      id: `mock-track-${index + 1}`,
      title,
      artists: [{ id: artist.id, name: artist.name }],
      durationMs,
      cover: cover(coverIndex),
    };
  },
);

export function artistCover(artist: MockArtist): Cover {
  return cover(artist.coverIndex);
}

const NOW = Date.now();
const DAY = 86_400_000;

const PLAYLIST_ROWS: [string, number, number, number, boolean][] = [
  ["Ночная смена", 8, 48, 10_260_000, true],
  ["Летнее", 9, 12, 3_060_000, true],
  ["music so good, i forgot to breathe", 2, 53, 9_120_000, true],
  ["KC2D", 10, 27, 5_400_000, true],
  ["channel orange forever", 11, 17, 3_480_000, false],
  ["мех-пилоты", 13, 31, 6_840_000, true],
  ["late drives", 14, 22, 4_500_000, false],
  ["for the gym", 17, 64, 13_200_000, true],
];

export const MOCK_PLAYLISTS: UserPlaylist[] = PLAYLIST_ROWS.map(
  ([title, coverIndex, trackCount, durationMs, isPublic], index) => ({
    id: `mock-playlist-${index + 1}`,
    ownerId: "mock-owner",
    title,
    description: null,
    isPublic,
    revision: 1,
    trackCount,
    durationMs,
    coverUrls: [coverAt(coverIndex)],
    createdAt: new Date(NOW - (index + 3) * 9 * DAY).toISOString(),
    updatedAt: new Date(NOW - (index + 1) * DAY).toISOString(),
  }),
);

export const MOCK_RECENT_GAPS_MS = [
  5 * 60_000,
  6 * 60_000,
  8 * 60_000,
  10 * 60_000,
  12 * 60_000,
  47 * 60_000,
  2 * 3_600_000,
  5 * 3_600_000,
  26 * 3_600_000,
  50 * 3_600_000,
];

export const MOCK_WEEK_PLAYS = [3, 1, 2, 1, 3, 2, 4];

export const MOCK_LISTENED_MS = {
  week: 87_120_000,
  month: 312_480_000,
  all: 2_948_400_000,
} as const;

export const MOCK_TASTE = {
  percent: 78,
  shared: ["ar-joji", "ar-glaive", "ar-magdalena"],
};

export const MOCK_GENRES = [
  { name: "Инди", plays: 412 },
  { name: "Рэп", plays: 388 },
  { name: "Поп-рок", plays: 251 },
  { name: "Рок", plays: 197 },
  { name: "Гиперпоп", plays: 164 },
  { name: "Хип-хоп", plays: 133 },
  { name: "Альтернатива", plays: 120 },
  { name: "R&B", plays: 98 },
  { name: "Электроника", plays: 76 },
  { name: "Джаз", plays: 41 },
];

export const MOCK_RECAP = {
  month: "2026-10",
  minutes: 2469,
  genre: "Альтернатива",
  trackIndex: 5,
  trackPlays: 71,
  artistId: "ar-magdalena",
  artistPlays: 71,
};

export const MOCK_QUOTE = {
  trackIndex: 0,
  line: "'Cause sometimes I look in her eyes, and that's where I find a glimpse of us",
};

export const MOCK_SHELF = [
  {
    id: "al-1",
    title: "channel ORANGE",
    artist: "Frank Ocean",
    coverIndex: 11,
  },
  { id: "al-2", title: "KC2D", artist: "Whitek3d", coverIndex: 10 },
  { id: "al-3", title: "Gemini Rights", artist: "Steve Lacy", coverIndex: 3 },
  {
    id: "al-4",
    title: "Mercurial World",
    artist: "Magdalena Bay",
    coverIndex: 16,
  },
  { id: "al-5", title: "Nectar", artist: "Joji", coverIndex: 2 },
  { id: "al-6", title: "Lyfë", artist: "Yeat", coverIndex: 17 },
  { id: "al-7", title: "Swimming", artist: "Mac Miller", coverIndex: 1 },
  { id: "al-8", title: "GNX", artist: "Kendrick Lamar", coverIndex: 15 },
];

export const MOCK_STICKERS = [
  {
    id: "st-1",
    name: "zeroxone",
    avatarIndex: 18,
    text: "Лучший вкус",
    emoji: "🙌",
  },
  {
    id: "st-2",
    name: "bystrak",
    avatarIndex: 19,
    text: "Лучший вкус",
    emoji: null,
  },
  {
    id: "st-3",
    name: "mira",
    avatarIndex: 5,
    text: "Лучший вкус",
    emoji: null,
  },
  {
    id: "st-4",
    name: "kotik",
    avatarIndex: 7,
    text: "Лучший вкус",
    emoji: "🙌",
  },
  {
    id: "st-5",
    name: "lev",
    avatarIndex: 13,
    text: "Лучший вкус",
    emoji: null,
  },
  {
    id: "st-6",
    name: "nastya",
    avatarIndex: 16,
    text: "Лучший вкус",
    emoji: null,
  },
  {
    id: "st-7",
    name: "deni",
    avatarIndex: 4,
    text: "Лучший вкус",
    emoji: null,
  },
  {
    id: "st-8",
    name: "sasha",
    avatarIndex: 12,
    text: "Лучший вкус",
    emoji: null,
  },
  {
    id: "st-9",
    name: "yuki",
    avatarIndex: 20,
    text: "Лучший вкус",
    emoji: null,
  },
];

export const MOCK_TASTE_AVATARS = [18, 16];

export const MOCK_MORE_ALBUMS = [
  { id: "al-9", title: "Ночная смена", artist: "MAYOT", coverIndex: 8 },
  { id: "al-10", title: "Летнее", artist: "Whitek3d", coverIndex: 9 },
  {
    id: "al-11",
    title: "Imaginal Disk",
    artist: "Magdalena Bay",
    coverIndex: 12,
  },
  { id: "al-12", title: "Blonde", artist: "Frank Ocean", coverIndex: 14 },
];

export const MOCK_LYRICS: Record<number, string[]> = {
  0: [
    "The city hums below the window glass",
    "'Cause sometimes I look in her eyes, and that's where I find a glimpse of us",
    "Every streetlight paints the hallway gold",
    "We were young enough to call it forever",
  ],
  1: [
    "Сижу на кухне, чай давно остыл",
    "Кусаю локти, будто так и надо",
    "Весна пришла, а я не заметил",
  ],
  6: [
    "Colors bleeding into the morning",
    "You were the image I couldn't keep",
    "Neon fading on the ceiling",
  ],
  10: [
    "Gold chains swinging in the summer haze",
    "Slow down, the night is ours to waste",
    "Pyramids rising where the river ends",
  ],
};

export const MOCK_MONTHS = [
  {
    month: "2026-10",
    minutes: 2469,
    genre: "Альтернатива",
    trackIndex: 5,
    artistId: "ar-magdalena",
  },
  {
    month: "2026-09",
    minutes: 2104,
    genre: "Рэп",
    trackIndex: 1,
    artistId: "ar-mayot",
  },
  {
    month: "2026-08",
    minutes: 1876,
    genre: "Инди",
    trackIndex: 0,
    artistId: "ar-joji",
  },
  {
    month: "2026-07",
    minutes: 2650,
    genre: "Гиперпоп",
    trackIndex: 7,
    artistId: "ar-glaive",
  },
  {
    month: "2026-06",
    minutes: 1532,
    genre: "Поп-рок",
    trackIndex: 12,
    artistId: "ar-olivia",
  },
  {
    month: "2026-05",
    minutes: 1990,
    genre: "Хип-хоп",
    trackIndex: 15,
    artistId: "ar-drake",
  },
];

export const MOCK_BADGES = [
  {
    id: "mock-badge-team",
    name: "Liner team",
    color: "#34d399",
    iconUrl: null,
  },
  {
    id: "mock-badge-early",
    name: "Early listener",
    color: "#a1a1aa",
    iconUrl: null,
  },
];
