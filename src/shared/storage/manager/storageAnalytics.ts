import { linerDb } from "@/shared/storage/linerDb";
import { audioCache } from "@/shared/storage/audioCache";
import { lyricsCache } from "@/shared/lyrics/store/lyricsCache";
import { useSavedTracksStore } from "@/shared/library/saved/store/savedTracksStore";
import { logger } from "@/shared/utils/logger";
import {
  LIBRARY_CATEGORY_IDS,
  type StorageAnalytics,
  type StorageCategoryItem,
} from "./storageTypes";

async function getCoverCacheBytes(): Promise<{ bytes: number; count: number }> {
  if (typeof window === "undefined" || !("caches" in window)) {
    return { bytes: 0, count: 0 };
  }
  try {
    const hasCovers = await window.caches.has("liner-covers-v2");
    if (!hasCovers) return { bytes: 0, count: 0 };
    const cache = await window.caches.open("liner-covers-v2");
    const requests = await cache.keys();
    const count = requests.length;
    if (count === 0) return { bytes: 0, count: 0 };

    const sampleLimit = Math.min(count, 20);
    let sampleBytes = 0;
    for (let i = 0; i < sampleLimit; i++) {
      const resp = await cache.match(requests[i]);
      if (resp) {
        const cl = resp.headers.get("content-length");
        if (cl) {
          sampleBytes += parseInt(cl, 10) || 0;
        } else {
          const blob = await resp.clone().blob();
          sampleBytes += blob.size;
        }
      }
    }
    const avg = sampleLimit > 0 ? sampleBytes / sampleLimit : 0;
    const estimated = Math.round(avg * count);
    return { bytes: estimated, count };
  } catch {
    return { bytes: 0, count: 0 };
  }
}

export async function getStorageAnalytics(): Promise<StorageAnalytics> {
  let audioBytes = 0;
  let coversBytes = 0;
  let coversCount = 0;
  let lyricsBytes = 0;
  let metadataBytes = 0;
  let cachePath = "";

  let electronStats: {
    cacheSize: number;
    httpCacheSize: number;
    codeCacheSize: number;
    serviceWorkerSize: number;
    indexedDbSize: number;
    localStorageSize: number;
    blobStorageSize: number;
    cachePath: string;
  } | null = null;

  if (typeof window !== "undefined" && window.linerElectron?.getCacheStats) {
    try {
      electronStats = await window.linerElectron.getCacheStats();
      if (electronStats.cachePath) {
        cachePath = electronStats.cachePath;
      }
    } catch (error) {
      logger.warn("cache-manager", "electron cache stats failed:", error);
    }
  }

  try {
    const audioTrackBytes = await linerDb.getTotalTrackBytes();
    const audioBlobBytes = await linerDb.getTotalAudioBytes();
    audioBytes = audioTrackBytes + audioBlobBytes;
  } catch (error) {
    logger.warn("cache-manager", "audio size failed:", error);
  }

  if (electronStats && electronStats.indexedDbSize > 0) {
    const totalIdbDisk =
      electronStats.indexedDbSize + (electronStats.blobStorageSize || 0);
    if (audioBytes > 0) {
      audioBytes = Math.max(audioBytes, totalIdbDisk);
    } else if (totalIdbDisk > 2 * 1024 * 1024) {
      audioBytes = totalIdbDisk;
    } else {
      audioBytes = 0;
    }
  }

  try {
    const coverStats = await getCoverCacheBytes();
    coversBytes = coverStats.bytes;
    coversCount = coverStats.count;
  } catch (error) {
    logger.warn("cache-manager", "cover size failed:", error);
  }

  if (electronStats && electronStats.serviceWorkerSize > 0) {
    if (coversBytes > 0) {
      coversBytes = Math.max(coversBytes, electronStats.serviceWorkerSize);
    } else if (electronStats.serviceWorkerSize > 1024 * 1024) {
      coversBytes = electronStats.serviceWorkerSize;
    } else {
      coversBytes = 0;
    }
  }

  try {
    const lBytes = await linerDb.getTotalLyricsBytes();
    const lStats = lyricsCache.getStats();
    lyricsBytes = lBytes + lStats.bytes;
  } catch (error) {
    logger.warn("cache-manager", "lyrics size failed:", error);
  }

  try {
    metadataBytes += await linerDb.getTotalArtistBytes();
  } catch (error) {
    logger.warn("cache-manager", "artist size failed:", error);
  }

  if (typeof window !== "undefined" && window.localStorage) {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      const v = localStorage.getItem(k) || "";
      const size = (k.length + v.length) * 2;
      if (
        k.startsWith("liner:playlist-covers") ||
        k.startsWith("liner:cover:")
      ) {
        coversBytes += size;
      } else if (
        k.startsWith("liner:search:") ||
        k.startsWith("liner:query:") ||
        k.startsWith("liner_search_") ||
        k.startsWith("search-cache") ||
        k === "liner_search_history"
      ) {
        metadataBytes += size;
      } else if (k.startsWith("liner:artist:")) {
        metadataBytes += size;
      } else if (
        k.startsWith("liner_lyrics_") ||
        k.startsWith("lyrics-storage")
      ) {
        if (
          !k.startsWith("liner_lyrics_v2_item_") &&
          k !== "liner_lyrics_v2_index" &&
          !k.startsWith("liner_lyrics_item_") &&
          k !== "liner_lyrics_lru_index"
        ) {
          lyricsBytes += size;
        }
      }
    }
  }

  let localBytes = 0;
  let localCount = 0;
  if (typeof window !== "undefined" && window.linerElectron?.localTracksUsage) {
    try {
      const usage = await window.linerElectron.localTracksUsage();
      localBytes = usage.bytes;
      localCount = usage.count;
    } catch (error) {
      logger.warn("cache-manager", "local tracks usage failed:", error);
    }
  }

  let likedBytes = 0;
  let likedCount = 0;
  let sharedBytes = 0;
  let sharedCount = 0;
  let freeBytes: number | undefined;
  if (typeof window !== "undefined" && window.linerElectron?.savedTracksUsage) {
    try {
      const claimedIds = useSavedTracksStore
        .getState()
        .records.map((record) => record.trackId);
      const [usage, claimed] = await Promise.all([
        window.linerElectron.savedTracksUsage(),
        claimedIds.length > 0 && window.linerElectron.savedTracksUsageOf
          ? window.linerElectron.savedTracksUsageOf(claimedIds)
          : Promise.resolve({ count: 0, bytes: 0 }),
      ]);
      likedBytes = claimed.bytes;
      likedCount = claimed.count;
      sharedCount = Math.max(0, usage.count - claimed.count);
      sharedBytes = sharedCount > 0 ? Math.max(0, usage.bytes - likedBytes) : 0;
      if (usage.freeBytes !== null) freeBytes = usage.freeBytes;
    } catch (error) {
      logger.warn("cache-manager", "saved tracks usage failed:", error);
    }
  }

  let deviceQuotaBytes: number | undefined;
  let deviceUsageBytes: number | undefined;
  let deviceUsagePercent: number | undefined;

  if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      deviceQuotaBytes = estimate.quota;
      deviceUsageBytes = estimate.usage;
      if (
        estimate.quota &&
        estimate.quota > 0 &&
        estimate.usage !== undefined
      ) {
        deviceUsagePercent = Math.min(
          100,
          Math.max(0.01, (estimate.usage / estimate.quota) * 100),
        );
      }
    } catch (error) {
      logger.warn("cache-manager", "storage estimate failed:", error);
    }
  }

  const categories: StorageCategoryItem[] = [
    {
      id: "covers",
      labelKey: "settings.storage.categories.covers",
      bytes: coversBytes,
      count: coversCount,
      color: "#06B6D4",
      group: "cache",
    },
    {
      id: "audio",
      labelKey: "settings.storage.categories.audio",
      bytes: audioBytes,
      color: "#8B5CF6",
      group: "cache",
    },
    {
      id: "lyrics",
      labelKey: "settings.storage.categories.lyrics",
      bytes: lyricsBytes,
      color: "#EC4899",
      group: "cache",
    },
    {
      id: "metadata",
      labelKey: "settings.storage.categories.metadata",
      bytes: metadataBytes,
      color: "#F59E0B",
      group: "cache",
    },
    {
      id: "local",
      labelKey: "settings.storage.categories.local",
      bytes: localBytes,
      count: localCount,
      color: "#047857",
      group: "music",
    },
    {
      id: "liked",
      labelKey: "settings.storage.categories.liked",
      bytes: likedBytes,
      count: likedCount,
      color: "#34D399",
      group: "music",
    },
    {
      id: "shared",
      labelKey: "settings.storage.categories.shared",
      bytes: sharedBytes,
      count: sharedCount,
      color: "#6EE7B7",
      group: "music",
    },
  ];

  const totalBytes = categories
    .filter((c) => !LIBRARY_CATEGORY_IDS.has(c.id))
    .reduce((sum, c) => sum + c.bytes, 0);

  const musicBytes = categories
    .filter((c) => c.group === "music")
    .reduce((sum, c) => sum + c.bytes, 0);

  return {
    categories,
    totalBytes,
    musicBytes,
    ...(freeBytes !== undefined ? { freeBytes } : {}),
    audioCacheLimitBytes: audioCache.getLimitBytes(),
    deviceQuotaBytes,
    deviceUsageBytes,
    deviceUsagePercent,
    cachePath,
  };
}

export function formatStorageBytes(bytes: number): string {
  if (bytes <= 0 || !Number.isFinite(bytes)) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
}
