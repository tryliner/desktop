import { linerDb } from "@/shared/storage/linerDb";
import { useLocalLibraryStore } from "@/shared/library/local/store/localLibraryStore";
import { useCachedTracksStore } from "@/shared/library/cached/store/cachedTracksStore";
import {
  audioCache,
  DEFAULT_AUDIO_CACHE_LIMIT_BYTES,
  MIN_AUDIO_CACHE_LIMIT_BYTES,
} from "@/shared/storage/audioCache";
import { queryCache } from "@/shared/cache/queryCache";
import {
  clearPersistedScreenCache,
  clearScreenCache,
} from "@/shared/cache/screenCache";
import { lyricsCache } from "@/shared/lyrics/store/lyricsCache";
import { removeStoredLyrics } from "@/shared/lyrics/store/lyricsLibrary";
import { clearCoverRegistry } from "@/shared/cover/coverArt";
import { useSearchHistoryStore } from "@/shared/search/searchHistoryStore";
import { debouncedStorage } from "@/shared/utils/storage";
import { bestEffort, bestEffortAsync } from "@/shared/lib/bestEffort";

import { type StorageAnalytics, type StorageCategoryId } from "./storageTypes";
import { getStorageAnalytics } from "./storageAnalytics";
export * from "./storageTypes";
export * from "./storageLocation";
export { getStorageAnalytics, formatStorageBytes } from "./storageAnalytics";
export { DEFAULT_AUDIO_CACHE_LIMIT_BYTES, MIN_AUDIO_CACHE_LIMIT_BYTES };

export function getAudioCacheLimitBytes(): number {
  return audioCache.getLimitBytes();
}

export async function setAudioCacheLimitBytes(bytes: number): Promise<void> {
  await audioCache.setLimitBytes(bytes);
}

const PRESERVED_STORAGE_KEYS = new Set([
  "liner_access_token",
  "liner_refresh_token",
  "liner_auth_session",
  "liner_locale",
  "theme",
]);

export async function clearMediaAndCoverCache(): Promise<void> {
  clearCoverRegistry();
  await clearStoredCovers();
}

async function clearStoredCovers(): Promise<void> {
  if (typeof window !== "undefined" && "caches" in window) {
    await bestEffortAsync(async () => {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key)));
    });
  }

  if (typeof window !== "undefined" && window.localStorage) {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (
        key &&
        (key.startsWith("liner:playlist-covers") ||
          key.startsWith("liner:cover:") ||
          key.startsWith("liner:cache:"))
      ) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }
  }
}

export async function clearSearchAndQueryCache(): Promise<void> {
  queryCache.clear();
  clearScreenCache();
  bestEffort(() => {
    useSearchHistoryStore.getState().clearHistory();
    debouncedStorage.removeItem("liner_search_history");
    debouncedStorage.flush();
  });

  if (typeof window !== "undefined" && window.localStorage) {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (
        key &&
        (key.startsWith("liner:search:") ||
          key.startsWith("liner:query:") ||
          key.startsWith("liner_search_") ||
          key.startsWith("search-cache") ||
          key === "liner_search_history")
      ) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }
  }
}

export async function clearApplicationCacheSafely(): Promise<void> {
  clearCoverRegistry();
  bestEffort(() => {
    useSearchHistoryStore.getState().clearHistory();
    debouncedStorage.removeItem("liner_search_history");
    debouncedStorage.flush();
  });

  await Promise.all([clearMediaAndCoverCache(), clearSearchAndQueryCache()]);

  if (typeof window !== "undefined" && window.localStorage) {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && !PRESERVED_STORAGE_KEYS.has(key)) {
        if (
          key.startsWith("liner:") ||
          key.startsWith("lyrics-storage") ||
          key === "player-temp"
        ) {
          keysToRemove.push(key);
        }
      }
    }
    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }
  }
}

export async function clearStorageCategories(
  categoryIds: StorageCategoryId[],
): Promise<void> {
  const set = new Set(categoryIds);
  if (set.has("local")) {
    await useLocalLibraryStore.getState().removeAll();
  }
  const isAllCategories =
    set.has("audio") &&
    set.has("covers") &&
    set.has("lyrics") &&
    set.has("metadata");

  if (set.has("audio")) {
    audioCache.invalidate();
    await linerDb.clearStore("audio");
    await linerDb.clearStore("tracks");
    if (isAllCategories) {
      await linerDb.close();
    }
    if (
      typeof window !== "undefined" &&
      window.linerElectron?.clearAudioCache
    ) {
      await window.linerElectron.clearAudioCache(isAllCategories);
    }
  }

  if (set.has("covers")) {
    await clearStoredCovers();
    if (
      typeof window !== "undefined" &&
      window.linerElectron?.clearCoversCache
    ) {
      await window.linerElectron.clearCoversCache();
    }
  }

  if (set.has("lyrics")) {
    lyricsCache.clear();
    await linerDb.clearStore("lyrics");
    if (typeof window !== "undefined" && window.localStorage) {
      localStorage.removeItem("lyrics-storage");
      const toRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("liner_lyrics_")) toRemove.push(k);
      }
      toRemove.forEach((k) => localStorage.removeItem(k));
    }
  }

  if (set.has("metadata")) {
    await linerDb.clearStore("artists");
    clearPersistedScreenCache();
    bestEffort(() => {
      useSearchHistoryStore.getState().clearHistory();
      debouncedStorage.removeItem("liner_search_history");
      debouncedStorage.flush();
    });
    if (typeof window !== "undefined" && window.localStorage) {
      const toRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (
          k &&
          (k.startsWith("liner:artist:") ||
            k.startsWith("liner:search:") ||
            k.startsWith("liner:query:") ||
            k.startsWith("liner_search_") ||
            k.startsWith("search-cache") ||
            k === "liner_search_history")
        ) {
          toRemove.push(k);
        }
      }
      toRemove.forEach((k) => localStorage.removeItem(k));
    }
  }

  if (typeof window !== "undefined" && window.linerElectron?.clearHttpCache) {
    await window.linerElectron.clearHttpCache();
  }
}

export async function removeTrackFromCache(trackId: string): Promise<void> {
  await useCachedTracksStore.getState().remove(trackId);
  await removeStoredLyrics(trackId);
  await refreshStorageAnalytics(true).catch(() => null);
}

export async function openCacheFolder(): Promise<boolean> {
  if (typeof window !== "undefined" && window.linerElectron?.openCacheFolder) {
    return window.linerElectron.openCacheFolder();
  }
  return false;
}

const CACHE_ANALYTICS_STORAGE_KEY = "liner_cached_storage_analytics";

function readPersistedAnalytics(): StorageAnalytics | null {
  if (typeof window === "undefined" || !window.sessionStorage) return null;
  try {
    const raw = sessionStorage.getItem(CACHE_ANALYTICS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StorageAnalytics) : null;
  } catch {
    return null;
  }
}

function writePersistedAnalytics(data: StorageAnalytics): void {
  if (typeof window === "undefined" || !window.sessionStorage) return;
  bestEffort(() =>
    sessionStorage.setItem(CACHE_ANALYTICS_STORAGE_KEY, JSON.stringify(data)),
  );
}

let cachedStorageAnalytics: StorageAnalytics | null = readPersistedAnalytics();
let inflightAnalytics: Promise<StorageAnalytics> | null = null;
const analyticsListeners = new Set<(data: StorageAnalytics) => void>();

export function subscribeStorageAnalytics(
  listener: (data: StorageAnalytics) => void,
): () => void {
  analyticsListeners.add(listener);
  return () => {
    analyticsListeners.delete(listener);
  };
}

export function forgetStorageAnalytics(): void {
  cachedStorageAnalytics = null;
  if (typeof window === "undefined" || !window.sessionStorage) return;
  bestEffort(() => sessionStorage.removeItem(CACHE_ANALYTICS_STORAGE_KEY));
}

export function getCachedStorageAnalytics(): StorageAnalytics | null {
  return cachedStorageAnalytics;
}

export async function refreshStorageAnalytics(
  force = false,
): Promise<StorageAnalytics> {
  if (inflightAnalytics) {
    if (!force) return cachedStorageAnalytics ?? inflightAnalytics;
    await inflightAnalytics.catch(() => null);
  }
  const request = getStorageAnalytics();
  inflightAnalytics = request;
  try {
    const data = await request;
    cachedStorageAnalytics = data;
    writePersistedAnalytics(data);
    for (const listener of analyticsListeners) listener(data);
    return data;
  } finally {
    if (inflightAnalytics === request) {
      inflightAnalytics = null;
    }
  }
}

export function initBackgroundStorageAnalytics(): void {
  if (typeof window === "undefined") return;

  setTimeout(() => {
    void refreshStorageAnalytics();
  }, 1500);
}

if (typeof window !== "undefined") {
  initBackgroundStorageAnalytics();
}
