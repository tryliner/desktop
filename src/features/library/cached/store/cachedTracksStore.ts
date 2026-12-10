import { create } from "zustand";
import { audioCache, linerDb } from "@/shared/storage";
import type { Track } from "@/shared/types";

export const CACHED_VISIBLE_ONLINE_KEY = "liner_cached_songs_online";

function readVisibleOnline(): boolean {
  try {
    return localStorage.getItem(CACHED_VISIBLE_ONLINE_KEY) !== "0";
  } catch {
    return true;
  }
}

export interface CachedTrack {
  track: Track;
  bytes: number;
  lastPlayedAt: number;
}

interface CachedTracksState {
  items: CachedTrack[];
  loaded: boolean;
  loading: boolean;
  visibleOnline: boolean;
  setVisibleOnline: (visible: boolean) => void;
  load: () => Promise<void>;
  remove: (trackId: string) => Promise<void>;
}

async function readCachedTracks(): Promise<CachedTrack[]> {
  const entries = await linerDb.listAudioEntries();
  const items = await Promise.all(
    entries.map(async (entry): Promise<CachedTrack | null> => {
      const record = await linerDb.getTrack(entry.trackId);
      if (!record) return null;
      return {
        track: {
          id: record.id,
          title: record.title,
          artists: record.artists,
          artistId: record.artistId,
          artistList: record.artistList,
          coverUrl: record.coverUrl ?? "",
          durationMs: record.durationMs,
          playCount: 0,
          album:
            record.albumId && record.albumTitle
              ? { id: record.albumId, title: record.albumTitle }
              : undefined,
        },
        bytes: entry.byteSize,
        lastPlayedAt: entry.lastPlayedAt ?? entry.savedAt,
      };
    }),
  );
  // tracks whose artists have no id (plenty of youtube uploads) are kept: they
  // used to be deleted here, so every visit wiped part of the cache
  return items
    .filter((item): item is CachedTrack => item !== null)
    .sort((a, b) => b.lastPlayedAt - a.lastPlayedAt);
}

// the list follows the cache once it has been read: a song cached after the page
// opened (screens stay mounted) never showed up
let watchingCache = false;
let reloadQueued = false;

function watchCache(): void {
  if (watchingCache) return;
  watchingCache = true;
  audioCache.subscribeCachedIds(() => {
    void useCachedTracksStore.getState().load();
  });
}

export const useCachedTracksStore = create<CachedTracksState>((set, get) => ({
  items: [],
  loaded: false,
  loading: false,
  visibleOnline: readVisibleOnline(),
  setVisibleOnline: (visible) => {
    try {
      localStorage.setItem(CACHED_VISIBLE_ONLINE_KEY, visible ? "1" : "0");
    } catch {}
    set({ visibleOnline: visible });
  },
  load: async () => {
    watchCache();
    if (get().loading) {
      reloadQueued = true;
      return;
    }
    set({ loading: true });
    try {
      set({ items: await readCachedTracks(), loaded: true });
    } finally {
      set({ loading: false });
      if (reloadQueued) {
        reloadQueued = false;
        void get().load();
      }
    }
  },
  remove: async (trackId) => {
    set({ items: get().items.filter((item) => item.track.id !== trackId) });
    await audioCache.deleteAudio(trackId);
  },
}));
