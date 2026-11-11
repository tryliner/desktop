import type { UserPlaylist } from "@/shared/contracts";
import type {
  LayoutBody,
  LayoutModule,
  MyProfileData,
  ProfileModule,
  ProfileModuleInfo,
  ProfileView,
  QuotableTrack,
  ShelfAlbum,
} from "../model/modules";
import { useAuthStore } from "@/features/auth/store/authStore";
import { pack } from "../lib/grid";
import type { ProfileSource } from "../lib/profileSourceTypes";
import {
  artistCover,
  MOCK_ARTISTS,
  MOCK_BADGES,
  MOCK_GENRES,
  MOCK_LYRICS,
  MOCK_MONTHS,
  MOCK_MORE_ALBUMS,
  MOCK_QUOTE,
  MOCK_SHELF,
  MOCK_STICKERS,
  MOCK_TASTE_AVATARS,
  coverAt,
  MOCK_LISTENED_MS,
  MOCK_PLAYLISTS,
  MOCK_RECENT_GAPS_MS,
  MOCK_TASTE,
  MOCK_TRACKS,
  MOCK_WEEK_PLAYS,
} from "./mockData";

const STORAGE_KEY = "liner:profile:local:v4";
const SIZES = [
  { w: 2, h: 1 },
  { w: 1, h: 1 },
];
type SettingInfo = ProfileModuleInfo["settings"][number];

const RANGE: SettingInfo = {
  name: "range",
  kind: "range",
  values: ["week", "month", "all"],
  default: "month",
};
const LIMIT: SettingInfo = {
  name: "limit",
  kind: "count",
  min: 3,
  max: 10,
  default: 5,
};

const CATALOGUE: ProfileModuleInfo[] = [
  {
    type: "top_tracks",
    tier: "free",
    sizes: SIZES,
    maxInstances: 2,
    defaultVisibility: "everyone",
    activity: "listeningHistory",
    viewerDependent: false,
    settings: [RANGE, LIMIT],
  },
  {
    type: "top_artists",
    tier: "free",
    sizes: SIZES,
    maxInstances: 2,
    defaultVisibility: "everyone",
    activity: "listeningHistory",
    viewerDependent: false,
    settings: [RANGE, LIMIT],
  },
  {
    type: "on_repeat",
    tier: "plus",
    sizes: SIZES,
    maxInstances: 1,
    defaultVisibility: "everyone",
    activity: "listeningHistory",
    viewerDependent: false,
    settings: [
      {
        name: "window",
        kind: "choice",
        values: ["week", "month"],
        default: "week",
      },
    ],
  },
  {
    type: "recent_tracks",
    tier: "free",
    sizes: SIZES,
    maxInstances: 1,
    defaultVisibility: "everyone",
    activity: "listeningHistory",
    viewerDependent: false,
    settings: [LIMIT],
  },
  {
    type: "pinned_playlists",
    tier: "free",
    sizes: SIZES,
    maxInstances: 1,
    defaultVisibility: "everyone",
    activity: null,
    viewerDependent: false,
    settings: [{ name: "playlistIds", kind: "playlists", max: 4, default: [] }],
  },
  {
    type: "taste_match",
    tier: "plus",
    sizes: SIZES,
    maxInstances: 1,
    defaultVisibility: "everyone",
    activity: "listeningHistory",
    viewerDependent: true,
    settings: [{ name: "showShared", kind: "toggle", default: true }],
  },
  {
    type: "top_genres",
    tier: "free",
    sizes: SIZES,
    maxInstances: 1,
    defaultVisibility: "everyone",
    activity: "listeningHistory",
    viewerDependent: false,
    settings: [RANGE, LIMIT],
  },
  {
    type: "monthly_recap",
    tier: "plus",
    sizes: SIZES,
    maxInstances: 1,
    defaultVisibility: "everyone",
    activity: "listeningHistory",
    viewerDependent: false,
    settings: [{ name: "month", kind: "month", default: null }],
  },
  {
    type: "lyric_quote",
    tier: "free",
    sizes: SIZES,
    maxInstances: 1,
    defaultVisibility: "everyone",
    activity: null,
    viewerDependent: false,
    settings: [
      {
        name: "quote",
        kind: "quote",
        default: { trackIndex: MOCK_QUOTE.trackIndex, line: MOCK_QUOTE.line },
      },
    ],
  },
  {
    type: "shelf",
    tier: "free",
    sizes: SIZES,
    maxInstances: 1,
    defaultVisibility: "everyone",
    activity: null,
    viewerDependent: false,
    settings: [
      {
        name: "albumIds",
        kind: "albums",
        max: 8,
        default: [
          "al-1",
          "al-2",
          "al-3",
          "al-4",
          "al-5",
          "al-6",
          "al-7",
          "al-8",
        ],
      },
    ],
  },
  {
    type: "friends_wall",
    tier: "free",
    sizes: SIZES,
    maxInstances: 1,
    defaultVisibility: "everyone",
    activity: null,
    viewerDependent: false,
    settings: [
      {
        name: "whoCanPost",
        kind: "choice",
        values: ["everyone", "friends", "nobody"],
        default: "friends",
      },
      { name: "approveFirst", kind: "toggle", default: true },
    ],
  },
];

const DEFAULT_LAYOUT = [
  {
    id: "top_tracks",
    type: "top_tracks",
    x: 0,
    y: 0,
    w: 2,
    h: 1,
    settings: { range: "month", limit: 5 },
  },
  {
    id: "top_artists",
    type: "top_artists",
    x: 2,
    y: 0,
    w: 1,
    h: 1,
    settings: { range: "month", limit: 5 },
  },
  { id: "on_repeat", type: "on_repeat", x: 3, y: 0, w: 1, h: 1, settings: {} },
  {
    id: "pinned_playlists",
    type: "pinned_playlists",
    x: 0,
    y: 1,
    w: 2,
    h: 1,
    settings: { playlistIds: ["mock-playlist-1", "mock-playlist-2"] },
  },
  {
    id: "recent_tracks",
    type: "recent_tracks",
    x: 2,
    y: 1,
    w: 1,
    h: 1,
    settings: { limit: 5 },
  },
  {
    id: "taste_match",
    type: "taste_match",
    x: 3,
    y: 1,
    w: 1,
    h: 1,
    settings: {},
  },
  {
    id: "top_genres",
    type: "top_genres",
    x: 0,
    y: 2,
    w: 2,
    h: 1,
    settings: { range: "month", limit: 5 },
  },
  {
    id: "monthly_recap",
    type: "monthly_recap",
    x: 2,
    y: 2,
    w: 2,
    h: 1,
    settings: {},
  },
  {
    id: "lyric_quote",
    type: "lyric_quote",
    x: 0,
    y: 3,
    w: 2,
    h: 1,
    settings: {
      quote: { trackIndex: MOCK_QUOTE.trackIndex, line: MOCK_QUOTE.line },
    },
  },
  { id: "shelf", type: "shelf", x: 2, y: 3, w: 2, h: 1, settings: {} },
  {
    id: "friends_wall",
    type: "friends_wall",
    x: 0,
    y: 4,
    w: 2,
    h: 1,
    settings: {},
  },
].map((module) => ({ ...module, visibility: "everyone" })) as LayoutModule[];

interface Stored {
  revision: number;
  modules: LayoutModule[];
  bannerUrl: string | null;
  playlists: UserPlaylist[];
}

let memory: Stored | null = null;

const BANNER_DB = "liner-profile-local";
const BANNER_STORE = "files";
const BANNER_KEY = "banner";

function bannerStore(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(BANNER_DB, 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore(BANNER_STORE);
    request.onerror = () => reject(request.error);
    request.onsuccess = () =>
      resolve(
        request.result
          .transaction(BANNER_STORE, mode)
          .objectStore(BANNER_STORE),
      );
  });
}

async function saveBannerFile(file: Blob | null): Promise<void> {
  try {
    const store = await bannerStore("readwrite");
    if (file) store.put(file, BANNER_KEY);
    else store.delete(BANNER_KEY);
  } catch {
    return;
  }
}

let bannerRestore: Promise<void> | null = null;

function restoreBanner(): Promise<void> {
  bannerRestore ??= bannerStore("readonly")
    .then(
      (store) =>
        new Promise<void>((resolve) => {
          const request = store.get(BANNER_KEY);
          request.onsuccess = () => {
            const file = request.result as Blob | undefined;
            const stored = load();
            if (file && !stored.bannerUrl) {
              memory = { ...stored, bannerUrl: URL.createObjectURL(file) };
            }
            resolve();
          };
          request.onerror = () => resolve();
        }),
    )
    .catch(() => undefined);
  return bannerRestore;
}

function load(): Stored {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Stored>;
      memory = {
        revision: parsed.revision ?? 0,
        modules: pack(
          (parsed.modules ?? DEFAULT_LAYOUT).map((module) => ({
            ...module,
            h: 1,
          })),
        ),
        bannerUrl: null,
        playlists: parsed.playlists ?? MOCK_PLAYLISTS,
      };
      return memory;
    }
  } catch {
    memory = null;
  }
  memory = {
    revision: 0,
    modules: DEFAULT_LAYOUT,
    bannerUrl: null,
    playlists: MOCK_PLAYLISTS,
  };
  return memory;
}

function persist(next: Stored) {
  memory = next;
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        revision: next.revision,
        modules: next.modules,
        playlists: next.playlists,
      }),
    );
  } catch {
    return;
  }
}

function settled<T>(value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), 60));
}

type Range = "week" | "month" | "all";

function rangeOf(settings: Record<string, unknown>): Range {
  const range = settings.range;
  return range === "week" || range === "all" ? range : "month";
}

function limitOf(settings: Record<string, unknown>): number {
  return typeof settings.limit === "number" ? settings.limit : 5;
}

function rotated<T>(items: T[], range: Range): T[] {
  const shift = range === "week" ? 0 : range === "month" ? 3 : 7;
  return [...items.slice(shift), ...items.slice(0, shift)];
}

function placed(module: LayoutModule) {
  return {
    id: module.id,
    x: module.x,
    y: module.y,
    w: module.w,
    h: module.h,
    visibility: module.visibility,
  };
}

function render(
  module: LayoutModule,
  playlists: UserPlaylist[],
): ProfileModule {
  const base = placed(module);
  const settings = module.settings as Record<string, unknown>;
  switch (module.type) {
    case "top_tracks": {
      const range = rangeOf(settings);
      const items = rotated(MOCK_TRACKS, range)
        .slice(0, limitOf(settings))
        .map((track, index) => ({ track, plays: 64 - index * 7 }));
      return {
        ...base,
        type: "top_tracks",
        state: "ready",
        data: { range, listenedMs: MOCK_LISTENED_MS[range], items },
      };
    }
    case "top_artists": {
      const range = rangeOf(settings);
      const items = rotated(MOCK_ARTISTS, range)
        .slice(0, limitOf(settings))
        .map((artist, index) => ({
          artist: { id: artist.id, name: artist.name },
          plays: 120 - index * 11,
          cover: artistCover(artist),
        }));
      return {
        ...base,
        type: "top_artists",
        state: "ready",
        data: { range, items },
      };
    }
    case "on_repeat": {
      const today = new Date();
      const month = settings.window === "month";
      const days = MOCK_WEEK_PLAYS.map((plays, index) => {
        const day = new Date(today.getTime() - (6 - index) * 86_400_000);
        return {
          date: day.toISOString().slice(0, 10),
          plays: month ? plays * 3 + (index % 3) : plays,
        };
      });
      return {
        ...base,
        type: "on_repeat",
        state: "ready",
        data: {
          track: MOCK_TRACKS[month ? 0 : 1]!,
          plays: month ? 71 : 23,
          days,
        },
      };
    }
    case "recent_tracks": {
      const now = Date.now();
      const items = MOCK_TRACKS.slice(8)
        .slice(0, limitOf(settings))
        .map((track, index) => ({
          track,
          playedAt: new Date(
            now - (MOCK_RECENT_GAPS_MS[index] ?? 0),
          ).toISOString(),
        }));
      return {
        ...base,
        type: "recent_tracks",
        state: "ready",
        data: { items },
      };
    }
    case "pinned_playlists": {
      const ids = Array.isArray(settings.playlistIds)
        ? (settings.playlistIds as string[])
        : [];
      const items = ids
        .map((id) => playlists.find((playlist) => playlist.id === id))
        .filter((playlist): playlist is UserPlaylist =>
          Boolean(playlist?.isPublic),
        );
      if (items.length === 0) {
        return { ...base, type: "pinned_playlists", state: "empty" };
      }
      return {
        ...base,
        type: "pinned_playlists",
        state: "ready",
        data: { items },
      };
    }
    case "taste_match":
      return {
        ...base,
        type: "taste_match",
        state: "ready",
        data: {
          percent: MOCK_TASTE.percent,
          sharedArtists: (settings.showShared === false
            ? []
            : MOCK_TASTE.shared
          ).map((id) => {
            const artist = MOCK_ARTISTS.find(
              (candidate) => candidate.id === id,
            );
            return { id, name: artist?.name ?? id };
          }),
        },
      };
    case "top_genres": {
      const range = rangeOf(settings);
      return {
        ...base,
        type: "top_genres",
        state: "ready",
        data: {
          range,
          items: rotated(MOCK_GENRES, range).slice(0, limitOf(settings)),
        },
      };
    }
    case "monthly_recap": {
      const recap =
        MOCK_MONTHS.find((entry) => entry.month === settings.month) ??
        MOCK_MONTHS[0]!;
      const artist =
        MOCK_ARTISTS.find((candidate) => candidate.id === recap.artistId) ??
        MOCK_ARTISTS[0]!;
      return {
        ...base,
        type: "monthly_recap",
        state: "ready",
        data: {
          month: recap.month,
          minutes: recap.minutes,
          genre: recap.genre,
          track: {
            track: MOCK_TRACKS[recap.trackIndex]!,
            plays: Math.round(recap.minutes / 35),
          },
          artist: {
            name: artist.name,
            cover: artistCover(artist),
            plays: Math.round(recap.minutes / 32),
          },
        },
      };
    }
    case "lyric_quote": {
      const quote = settings.quote as
        { trackIndex?: number; line?: string } | undefined;
      const trackIndex = quote?.trackIndex ?? MOCK_QUOTE.trackIndex;
      return {
        ...base,
        type: "lyric_quote",
        state: "ready",
        data: {
          track: MOCK_TRACKS[trackIndex] ?? MOCK_TRACKS[0]!,
          line: quote?.line ?? MOCK_QUOTE.line,
        },
      };
    }
    case "shelf": {
      const library = allAlbums();
      const ids = Array.isArray(settings.albumIds)
        ? (settings.albumIds as string[])
        : library.slice(0, 8).map((album) => album.id);
      const items = ids
        .map((id) => library.find((album) => album.id === id))
        .filter((album): album is ShelfAlbum => Boolean(album));
      if (items.length === 0) {
        return { ...base, type: "shelf", state: "empty" };
      }
      return {
        ...base,
        type: "shelf",
        state: "ready",
        data: { total: items.length, items },
      };
    }
    case "friends_wall": {
      const owner = useAuthStore.getState().user;
      return {
        ...base,
        type: "friends_wall",
        state: "ready",
        data: {
          ownerName: owner?.username ?? "profiledev",
          total: MOCK_STICKERS.length,
          stickers: MOCK_STICKERS.map((sticker) => ({
            id: sticker.id,
            author: {
              name: sticker.name,
              avatarUrl: coverAt(sticker.avatarIndex),
            },
            text: sticker.text,
            emoji: sticker.emoji,
          })),
        },
      };
    }
  }
}

function allAlbums(): ShelfAlbum[] {
  return [...MOCK_SHELF, ...MOCK_MORE_ALBUMS].map((album) => ({
    id: album.id,
    title: album.title,
    artist: album.artist,
    coverUrl: coverAt(album.coverIndex),
  }));
}

function infoOf(type: LayoutModule["type"]): ProfileModuleInfo {
  return CATALOGUE.find((info) => info.type === type) ?? CATALOGUE[0]!;
}

function myProfile(stored: Stored): MyProfileData {
  const user = useAuthStore.getState().user;
  return {
    revision: stored.revision,
    modules: stored.modules,
    activity: { listeningHistory: true, nowPlaying: true },
    identity: {
      displayName: user?.displayName ?? "Profile Dev",
      bio: "Local profile, nothing here reaches the server.",
      nameFont: null,
      telegramHandle: "liner_app",
      discord: null,
    },
  };
}

let nextId = 0;

export const localProfileApi: ProfileSource = {
  local: true,
  async getProfile(): Promise<ProfileView> {
    await restoreBanner();
    const stored = load();
    const user = useAuthStore.getState().user;
    return settled({
      isOwner: true,
      user: {
        id: user?.id ?? "local-user",
        username: user?.username ?? "profiledev",
        displayName: user?.displayName ?? "Profile Dev",
        avatarUrl: user?.avatarUrl ?? null,
        bannerUrl: stored.bannerUrl,
        avatarFrame: null,
        plus: true,
        bio: "Local profile, nothing here reaches the server.",
        nameFont: null,
        telegramHandle: "liner_app",
        discord: null,
        badges: MOCK_BADGES,
      },
      modules: stored.modules.map((module) => render(module, stored.playlists)),
    });
  },
  getProfileModuleCatalogue(): Promise<{ items: ProfileModuleInfo[] }> {
    return settled({ items: CATALOGUE });
  },
  getMyProfile(): Promise<MyProfileData> {
    return settled(myProfile(load()));
  },
  getProfilePreviews(): Promise<{ items: ProfileModule[] }> {
    const stored = load();
    const items = CATALOGUE.map((info) =>
      render(
        {
          id: info.type,
          type: info.type,
          x: 0,
          y: 0,
          w: 2,
          h: 1,
          visibility: "everyone",
          settings:
            info.type === "pinned_playlists"
              ? { playlistIds: ["mock-playlist-1", "mock-playlist-2"] }
              : { range: "month", limit: 5 },
        } as LayoutModule,
        stored.playlists,
      ),
    );
    return settled({ items });
  },
  saveProfileLayout(body: LayoutBody): Promise<MyProfileData> {
    const stored = load();
    const modules = pack(
      body.modules.map((entry) => {
        const existing = stored.modules.find(
          (module) => module.id === entry.id,
        );
        const info = infoOf(entry.type);
        nextId += 1;
        return {
          id: entry.id ?? `m_local_${Date.now().toString(36)}_${nextId}`,
          type: entry.type,
          x: entry.x,
          y: entry.y,
          w: entry.w ?? existing?.w ?? info.sizes[0]!.w,
          h: 1,
          visibility: entry.visibility ?? existing?.visibility ?? "everyone",
          settings: {
            ...Object.fromEntries(
              info.settings.map((setting) => [setting.name, setting.default]),
            ),
            ...existing?.settings,
            ...entry.settings,
          },
        } as LayoutModule;
      }),
    );
    const next = { ...stored, revision: stored.revision + 1, modules };
    persist(next);
    return settled(myProfile(next));
  },
  listPlaylists(): Promise<{ items: UserPlaylist[] }> {
    return settled({ items: load().playlists });
  },
  setPlaylistVisibility(id: string, isPublic: boolean): Promise<UserPlaylist> {
    const stored = load();
    const playlists = stored.playlists.map((playlist) =>
      playlist.id === id ? { ...playlist, isPublic } : playlist,
    );
    persist({ ...stored, playlists });
    const updated = playlists.find((playlist) => playlist.id === id);
    return updated
      ? settled(updated)
      : Promise.reject(new Error("no playlist"));
  },
  async uploadBanner(file: File): Promise<void> {
    const stored = load();
    if (stored.bannerUrl) URL.revokeObjectURL(stored.bannerUrl);
    memory = { ...stored, bannerUrl: URL.createObjectURL(file) };
    await saveBannerFile(file);
  },
  async removeBanner(): Promise<void> {
    const stored = load();
    if (stored.bannerUrl) URL.revokeObjectURL(stored.bannerUrl);
    memory = { ...stored, bannerUrl: null };
    await saveBannerFile(null);
  },
  previewModule(module: LayoutModule) {
    return Promise.resolve(render(module, load().playlists));
  },
  listAlbums() {
    return settled(allAlbums());
  },
  listQuotableTracks() {
    return settled(
      Object.entries(MOCK_LYRICS).map(([index, lines]): QuotableTrack => {
        const track = MOCK_TRACKS[Number(index)]!;
        return {
          id: String(index),
          title: track.title,
          artist: track.artists.map((artist) => artist.name).join(", "),
          coverUrl: track.cover?.url ?? "",
          lines,
        };
      }),
    );
  },
  tasteMock() {
    return settled({
      avatars: MOCK_TASTE_AVATARS.map((index) => coverAt(index)),
      partner: "zeroxone",
    });
  },
  reset() {
    memory = null;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      return;
    }
  },
};
